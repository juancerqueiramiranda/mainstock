import { renderBanners } from '../../app/banners.js';
import { showError } from '../../app/boot.js';
import { startDataListeners, stopDataListeners, stopListeners } from '../../app/listeners.js';
import { showSection } from '../../app/navigation.js';
import { canSee, renderShell } from '../../app/shell.js';
import { showView } from '../../app/views.js';
import { $ } from '../../components/dom.js';
import { closeModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { ROLES } from '../../lib/roles.js';
import { state } from '../../lib/state.js';
import { loadPendingEmail, syncAccountEmail } from '../account/emailChange.js';
import { isSupport } from '../tickets/ticketRules.js';
import { USERNAME_RE, hasPassword, isAdminEmail, isDevEmail, readResetData } from './accounts.js';
import { friendlyError } from './authErrors.js';
import { showAuthPanel } from './authPanels.js';
import { startIdleTimer } from './idleTimer.js';
import { showCreatePasswordView, showUsernameView } from './onboarding.js';
import { clearPending, readPending } from './pendingSignup.js';
import { setVerifyStatus, startVerifyPolling, stopVerifyPolling, unlockResend } from './verification.js';

export async function handleAuth(user) {
  stopListeners();
  stopVerifyPolling();
  state.user = user;
  state.profile = null;
  state.level = 0;

  if (!user) {
    // Se abriu direto em #criar-conta ou #recuperar-senha, começa nessa tela
    showAuthPanel(state.authPanel || 'login');
    state.authPanel = null;
    showView('auth');
    return;
  }

  if (!user.emailVerified) {
    $('#verify-email').textContent = user.email;
    if (!$('#verify-status').classList.contains('ok')) {
      setVerifyStatus(
        'Sua conta ainda não foi confirmada. Procure o e-mail de confirmação ou clique em "Reenviar e-mail".'
      );
    }
    showView('verify');
    startVerifyPolling();
    return;
  }

  showView('boot');
  const hasProfile = await ensureProfile(user);
  if (!hasProfile) {
    showUsernameView(user, await readResetData(user.uid));
    return;
  }
  const { F, db } = state.fb;
  // Conta feita antes da mudança para nome.stock: escolhe o usuário novo antes de entrar
  const current = (await F.getDoc(F.doc(db, 'users', user.uid))).data();
  if (current && !USERNAME_RE.test(current.username || '')) {
    showUsernameView(user, current, true);
    return;
  }
  if (!hasPassword(user)) {
    await showCreatePasswordView(user);
    return;
  }
  state.profileUnsub = F.onSnapshot(
    F.doc(db, 'users', user.uid),
    (snap) => {
      // Perfil apagado com a pessoa logada (reset ou exclusão): volta para o cadastro
      if (!snap.exists()) {
        handleAuth(state.fb.auth.currentUser).catch((error) => showError(error));
        return;
      }
      applyProfile({ id: snap.id, ...snap.data() });
    },
    (error) => showError(error)
  );
  startIdleTimer();
}

// Garante o perfil no banco. Devolve false quando a pessoa ainda precisa escolher o usuário.
async function ensureProfile(user) {
  const { F, db } = state.fb;
  const snap = await F.getDoc(F.doc(db, 'users', user.uid));
  if (snap.exists()) {
    clearPending(user.uid);
    return true;
  }
  const pending = readPending(user.uid);
  if (!pending) return false;
  if (!pending.sector) return false;
  try {
    await createProfile(user, pending.name, pending.username, pending.sector);
    return true;
  } catch (error) {
    state.usernameError =
      error.code === 'username-taken'
        ? `O usuário ${pending.username} foi ocupado por outra pessoa. Escolha outro.`
        : friendlyError(error);
    return false;
  }
}

export async function createProfile(user, name, username, sector) {
  const { F, db } = state.fb;
  const reserved = await F.getDoc(F.doc(db, 'usernames', username));
  if (reserved.exists() && reserved.data().uid !== user.uid)
    throw Object.assign(new Error('taken'), { code: 'username-taken' });
  const reset = await readResetData(user.uid);
  const batch = F.writeBatch(db);
  batch.set(F.doc(db, 'users', user.uid), {
    name: name.slice(0, 80),
    username,
    sector: sector.slice(0, 40),
    email: user.email,
    role: isAdminEmail(user.email) ? 'admin' : 'pendente',
    active: true,
    createdAt: F.serverTimestamp(),
    updatedAt: F.serverTimestamp()
  });
  // Depois de um reset o nome continua reservado para a pessoa: só cria a reserva se não existir
  if (!reserved.exists()) batch.set(F.doc(db, 'usernames', username), { uid: user.uid, email: user.email });
  if (reset) {
    // Trocou de usuário ao refazer o cadastro: solta o nome antigo
    if (reset.username && reset.username !== username) {
      const old = await F.getDoc(F.doc(db, 'usernames', reset.username));
      if (old.exists() && old.data().uid === user.uid) batch.delete(F.doc(db, 'usernames', reset.username));
    }
    batch.delete(F.doc(db, 'resets', user.uid));
  }
  await batch.commit();
  clearPending(user.uid);
}

export function applyProfile(profile) {
  const previousReal = state.realLevel;
  state.profile = profile;
  // O e-mail do login mudou (troca confirmada): o perfil e o nome.stock passam a apontar para o novo
  if (profile?.email && state.user?.email && profile.email.toLowerCase() !== state.user.email.toLowerCase())
    syncAccountEmail();
  // Troca de e-mail esperando confirmação (lida uma vez por login)
  if (profile && state.pendingLoadedFor !== state.user?.uid) {
    state.pendingLoadedFor = state.user?.uid;
    state.pendingEmail = '';
    loadPendingEmail();
  }
  const roleLevel = profile && profile.active ? (ROLES[profile.role]?.level ?? 0) : 0;
  state.realLevel = isDevEmail(state.user?.email) ? 5 : isAdminEmail(state.user?.email) ? 4 : roleLevel;
  if (state.realLevel < 5) state.viewAs = null;
  state.level = state.viewAs || state.realLevel;
  renderBanners();

  if (state.config?.maintenance && state.realLevel < 5 && state.realLevel > 0) {
    stopDataListeners();
    $('#maintenance-text').textContent =
      state.config.maintenanceMessage || 'Estamos fazendo ajustes no inventário. Volte em alguns minutos.';
    showView('maintenance');
    return;
  }

  if (state.level === 0) {
    stopDataListeners();
    const inactive = profile && profile.active === false;
    $('#pending-title').textContent = inactive ? 'Acesso desativado' : 'Cadastro recebido';
    $('#pending-text').textContent = inactive
      ? 'Sua conta foi desativada por um administrador. Fale com o administrador se achar que isso é um engano.'
      : 'Seu e-mail foi confirmado. Agora um administrador precisa liberar o seu acesso. Esta tela atualiza sozinha quando isso acontecer.';
    showView('pending');
    return;
  }

  // Mudou o nível ou entrou/saiu da TI: refaz as leituras (a de chamados depende de ser suporte)
  const wasSupport = state.supportOn;
  state.supportOn = isSupport();
  if (previousReal !== state.realLevel || wasSupport !== state.supportOn || !state.listeners.length) {
    stopDataListeners();
    startDataListeners();
  }
  renderShell();
  showView('app');
  showSection(canSee(state.section) ? state.section : 'painel');
}

export async function signOutNow(message) {
  stopListeners();
  unlockResend();
  setVerifyStatus('');
  closeModal();
  if (state.fb) await state.fb.A.signOut(state.fb.auth);
  if (message) toast(message);
}
