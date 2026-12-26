import { showError } from '../../app/boot.js';
import { showView } from '../../app/views.js';
import { busy } from '../../components/busy.js';
import { $ } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { logError } from '../../lib/errorLog.js';
import { state } from '../../lib/state.js';
import {
  addPasswordToAccount,
  hasPassword,
  newFormatUsername,
  normalizeUsername,
  readNewPassword,
  sectorOptions,
  suggestUsername,
  usernameProblem,
  usernameTaken
} from './accounts.js';
import { friendlyError } from './authErrors.js';
import { readPending } from './pendingSignup.js';
import { createProfile, handleAuth } from './session.js';

// Troca o usuário antigo pelo novo na mesma conta, sem perder nível de acesso nem histórico
async function renameUser(user, name, username, sector) {
  const { F, db } = state.fb;
  const profileRef = F.doc(db, 'users', user.uid);
  const old = (await F.getDoc(profileRef)).data();
  const batch = F.writeBatch(db);
  batch.set(F.doc(db, 'usernames', username), { uid: user.uid, email: user.email });
  batch.update(profileRef, {
    name: name.slice(0, 80),
    username,
    sector: sector.slice(0, 40),
    updatedAt: F.serverTimestamp()
  });
  if (old.username) batch.delete(F.doc(db, 'usernames', old.username));
  await batch.commit();
  state.renamingUser = false;
}

export async function showCreatePasswordView(user) {
  const { F, db } = state.fb;
  const snap = await F.getDoc(F.doc(db, 'users', user.uid));
  const username = snap.exists() ? snap.data().username : '';
  $('#pw-user-label').textContent = username || 'nome.stock';
  $('#cp-username').value = username || user.email;
  $('#form-create-password').reset();
  $('#cp-username').value = username || user.email;
  $('#create-password-error').textContent = '';
  showView('password');
  $('#cp-password').focus();
}

export async function onCreatePassword(event) {
  event.preventDefault();
  const errorEl = $('#create-password-error');
  errorEl.textContent = '';
  const password = readNewPassword('cp', errorEl);
  if (!password) return;
  const user = state.fb.auth.currentUser;
  await busy(event.submitter, async () => {
    try {
      await addPasswordToAccount(user, password);
      await user.reload();
      toast('Senha criada. Agora você também entra com seu usuário.', 'success');
      await handleAuth(state.fb.auth.currentUser).catch((error) => showError(error));
    } catch (error) {
      errorEl.textContent = friendlyError(error);
    }
  });
}

// renaming: a conta já existe e só precisa de um usuário no formato novo
export function showUsernameView(user, reset = null, renaming = false) {
  const pending = readPending(user.uid);
  state.renamingUser = renaming;
  $('#un-name').value = pending?.name || reset?.name || user.displayName || '';
  $('#un-user').value =
    pending?.username || (renaming ? newFormatUsername(reset.username) : reset?.username) || suggestUsername(user);
  $('#un-email').value = user.email;
  const sector = pending?.sector || reset?.sector || '';
  $('#un-sector').value = sectorOptions().includes(sector) ? sector : '';
  // Depois de um reset os dados já vêm preenchidos: a pessoa só confere e conclui
  $('#un-reset-note').classList.toggle('hidden', !reset || renaming);
  $('#un-rename-note').classList.toggle('hidden', !renaming);
  const needsPassword = !hasPassword(user);
  $('#un-pass-block').classList.toggle('hidden', !needsPassword);
  $('#un-password').value = '';
  $('#un-password2').value = '';
  $('#username-error').textContent = state.usernameError || '';
  state.usernameError = '';
  showView('username');
  $('#un-user').focus();
}

export async function onChooseUsername(event) {
  event.preventDefault();
  const errorEl = $('#username-error');
  errorEl.textContent = '';
  const user = state.fb.auth.currentUser;
  const name = $('#un-name').value.trim();
  const username = normalizeUsername($('#un-user').value);
  const sector = $('#un-sector').value;
  if (!name) {
    errorEl.textContent = 'Digite seu nome completo.';
    return;
  }
  const problem = usernameProblem(username);
  if (problem) {
    errorEl.textContent = problem;
    return;
  }
  if (!sector) {
    errorEl.textContent = 'Escolha o seu setor.';
    return;
  }
  const needsPassword = !hasPassword(user);
  let password = null;
  if (needsPassword) {
    password = readNewPassword('un', errorEl);
    if (!password) return;
  }
  await busy(event.submitter, async () => {
    try {
      if (await usernameTaken(username, user.uid)) {
        errorEl.textContent = `O usuário ${username} já está em uso. Escolha outro.`;
        return;
      }
      // Primeiro o perfil, com o token renovado: ligar a senha antes mudava a conta
      // no meio do caminho e o banco recusava o cadastro.
      await user.getIdToken(true);
      if (state.renamingUser) await renameUser(user, name, username, sector);
      else await createProfile(user, name, username, sector);
      if (needsPassword) {
        try {
          await addPasswordToAccount(user, password);
          await user.reload();
        } catch (error) {
          // O cadastro já foi feito; a tela de "Criar senha" aparece em seguida para tentar de novo.
          logError(error.code || 'senha-falhou', error.message, 'cadastro-senha');
        }
      }
      await handleAuth(user).catch((error) => showError(error));
    } catch (error) {
      logError(error.code || 'cadastro-falhou', error.message, 'cadastro-google');
      errorEl.textContent =
        error.code === 'username-taken' ? `O usuário ${username} já está em uso. Escolha outro.` : friendlyError(error);
    }
  });
}
