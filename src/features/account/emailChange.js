import { busy } from '../../components/busy.js';
import { $, clear, h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { closeModal, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { logError, reportError } from '../../lib/errorLog.js';
import { state } from '../../lib/state.js';
import { hasPassword, isAdminEmail, isDevEmail, usernameEntry } from '../auth/accounts.js';
import { friendlyError } from '../auth/authErrors.js';
import { isDesktopApp } from '../auth/googleLogin.js';
import { sendWithFallback } from '../auth/verification.js';

// ---------- Trocar o e-mail da conta ----------
// O Firebase manda um link para o e-mail novo; a troca só acontece quando a pessoa clica nele.
// O e-mail antigo recebe um aviso com um link para desfazer, se não tiver sido ela.
// Depois da troca o Firebase encerra as sessões abertas: a pessoa entra de novo com o mesmo nome.stock e senha.
let syncingEmail = false;

let emailWatch = null;

const emailLocked = () => isAdminEmail(state.user?.email) || isDevEmail(state.user?.email);

export function renderEmailChange() {
  const button = $('#email-change');
  const note = $('#email-pending');
  if (!button || !note) return;
  button.classList.remove('hidden');
  const pending = state.pendingEmail;
  note.classList.toggle('hidden', !pending);
  if (pending) {
    clear(
      note,
      'Aguardando você confirmar ',
      h('strong', {}, pending),
      '. Abra o link que mandamos para esse e-mail. Até lá, o login continua com o atual. ',
      h('button', { type: 'button', class: 'link', onclick: () => openEmailChange(pending) }, 'Reenviar')
    );
  }
  watchEmailChange();
}

// Lê do nome.stock se há uma troca esperando confirmação
export async function loadPendingEmail() {
  if (!state.profile?.username) return;
  const entry = await usernameEntry(state.profile.username);
  const pending =
    entry?.pendingEmail && entry.pendingEmail.toLowerCase() !== (state.user?.email || '').toLowerCase()
      ? entry.pendingEmail
      : '';
  if (pending !== (state.pendingEmail || '')) {
    state.pendingEmail = pending;
    renderEmailChange();
  }
}

// Enquanto espera a confirmação, confere quando a pessoa volta para o sistema (e de tempos em tempos)
function watchEmailChange() {
  if (!state.pendingEmail || !state.user) {
    clearInterval(emailWatch);
    emailWatch = null;
    return;
  }
  if (emailWatch) return;
  emailWatch = setInterval(() => {
    if (document.visibilityState === 'visible') checkEmailChange();
  }, 20000);
}

export async function checkEmailChange() {
  if (!state.user) {
    clearInterval(emailWatch);
    emailWatch = null;
    return;
  }
  if (!state.pendingEmail || syncingEmail) return;
  try {
    await state.user.reload();
  } catch (error) {
    if (['auth/user-token-expired', 'auth/invalid-user-token'].includes(error.code)) emailChangedSignOut();
    return;
  }
  if (state.profile?.email && state.user.email && state.user.email.toLowerCase() !== state.profile.email.toLowerCase())
    syncAccountEmail();
}

async function emailChangedSignOut() {
  clearInterval(emailWatch);
  emailWatch = null;
  state.pendingEmail = '';
  toast('Seu e-mail foi trocado. Entre de novo com o mesmo usuário e senha.', 'success');
  try {
    await state.fb.A.signOut(state.fb.auth);
  } catch {
    /* já saiu */
  }
}

export async function syncAccountEmail() {
  if (syncingEmail || !state.user) return;
  syncingEmail = true;
  const { F, db } = state.fb;
  try {
    await state.user.getIdToken(true); // o banco confere o e-mail novo pelo token
    const email = state.user.email;
    const batch = F.writeBatch(db);
    batch.update(F.doc(db, 'users', state.user.uid), { email, updatedAt: F.serverTimestamp() });
    if (state.profile?.username) {
      batch.update(F.doc(db, 'usernames', state.profile.username), { email, pendingEmail: F.deleteField() });
    }
    await batch.commit();
    state.pendingEmail = '';
    $('#profile-email').value = email;
    renderEmailChange();
    toast(`Pronto: seu e-mail agora é ${email}.`, 'success');
  } catch (error) {
    if (['auth/user-token-expired', 'auth/invalid-user-token'].includes(error.code)) emailChangedSignOut();
    else reportError(error, 'troca de e-mail');
  } finally {
    syncingEmail = false;
  }
}

export function openEmailChange(prefill = '') {
  const { A } = state.fb;
  // Admin principal e Dev: o acesso vem deste e-mail (config.js e firestore.rules)
  const locked = emailLocked();
  const lockedNote = locked
    ? h(
        'div',
        { class: 'email-locked-note' },
        h(
          'strong',
          {},
          `Atenção: seu acesso de ${isDevEmail(state.user.email) ? 'Dev e de administrador principal' : 'administrador principal'} vem deste e-mail.`
        ),
        h(
          'p',
          {},
          'Antes de clicar no link de confirmação, coloque o e-mail novo nas listas ADMIN_EMAILS e DEV_EMAILS (em js/config.js e no firestore.rules) e publique as regras. Se confirmar antes, você entra como uma conta comum e perde esse acesso até as listas serem atualizadas.'
        )
      )
    : null;
  const understood = locked ? h('input', { type: 'checkbox' }) : null;
  const withPassword = hasPassword(state.user);
  const newEmail = h('input', {
    type: 'email',
    autocomplete: 'email',
    maxlength: '120',
    value: prefill,
    placeholder: 'nome@exemplo.com'
  });
  const password = withPassword
    ? h('input', { type: 'password', autocomplete: 'current-password', maxlength: '128' })
    : null;
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const send = h(
    'button',
    { type: 'button', class: 'btn btn-primary' },
    withPassword ? 'Enviar link de confirmação' : 'Confirmar com o Google e enviar'
  );

  // Antes de mexer no e-mail o Firebase pede que a pessoa prove que é ela
  const confirmIdentity = async () => {
    if (withPassword) {
      await A.reauthenticateWithCredential(
        state.user,
        A.EmailAuthProvider.credential(state.user.email, password.value)
      );
    } else if (isDesktopApp()) {
      const token = await window.__TAURI_INTERNALS__.invoke('google_login');
      await A.reauthenticateWithCredential(state.user, A.GoogleAuthProvider.credential(token));
    } else {
      const provider = new A.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account', login_hint: state.user.email });
      await A.reauthenticateWithPopup(state.user, provider);
    }
  };

  send.addEventListener('click', () =>
    busy(send, async () => {
      errorEl.textContent = '';
      const email = newEmail.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorEl.textContent = 'Digite um e-mail válido.';
        return;
      }
      if (email === (state.user.email || '').toLowerCase()) {
        errorEl.textContent = 'Esse já é o seu e-mail.';
        return;
      }
      if (withPassword && !password.value) {
        errorEl.textContent = 'Digite sua senha atual.';
        return;
      }
      if (locked && !understood.checked) {
        errorEl.textContent = 'Marque que você entendeu o aviso sobre o seu acesso.';
        return;
      }
      try {
        await confirmIdentity();
        await sendWithFallback((settings) => A.verifyBeforeUpdateEmail(state.user, email, settings));
        // Guarda o e-mail novo no nome.stock: assim o login continua funcionando logo depois da confirmação
        if (state.profile?.username) {
          const { F, db } = state.fb;
          await F.updateDoc(F.doc(db, 'usernames', state.profile.username), { pendingEmail: email });
        }
        state.pendingEmail = email;
        renderEmailChange();
        closeModal();
        toast(`Enviamos o link para ${email}. A troca só acontece quando você clicar nele.`, 'success');
      } catch (error) {
        const code = typeof error === 'string' ? error : error?.code;
        errorEl.textContent =
          code === 'auth/invalid-credential' || code === 'auth/wrong-password'
            ? 'A senha atual está errada.'
            : code === 'auth/email-already-in-use'
              ? 'Esse e-mail já é usado por outra conta.'
              : code === 'auth/user-mismatch'
                ? 'Escolha a mesma conta Google com que você entra no sistema.'
                : [
                      'auth/popup-closed-by-user',
                      'auth/cancelled-popup-request',
                      'auth/user-cancelled',
                      'cancelled'
                    ].includes(code)
                  ? 'Confirmação com o Google cancelada.'
                  : code === 'auth/too-many-requests'
                    ? 'Foram muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
                    : typeof error === 'string'
                      ? 'Não foi possível confirmar com o Google agora. Tente de novo.'
                      : friendlyError(error);
        if (
          ![
            'auth/invalid-credential',
            'auth/wrong-password',
            'auth/email-already-in-use',
            'cancelled',
            'auth/popup-closed-by-user'
          ].includes(code)
        ) {
          logError(code || 'trocar-email', error?.message || String(error), 'trocar-email');
        }
      }
    })
  );

  openModal({
    title: 'Trocar e-mail',
    body: h(
      'div',
      { class: 'stack-form' },
      h('p', { class: 'muted small' }, 'Seu e-mail atual é ', h('strong', {}, state.user.email), '.'),
      lockedNote,
      field('E-mail novo', newEmail),
      password
        ? field('Sua senha atual', password, 'Para confirmar que é você.')
        : h(
            'p',
            { class: 'muted small' },
            'Sua conta entra pelo Google: vamos pedir para você escolher a sua conta de novo, para confirmar que é você.'
          ),
      h(
        'ul',
        { class: 'confirm-list small' },
        h('li', {}, 'Mandamos um link para o e-mail novo. A troca só acontece quando você clicar nele.'),
        h('li', {}, 'Até lá, nada muda: você continua entrando como sempre.'),
        h('li', {}, 'Depois de confirmar, entre de novo com o mesmo usuário (nome.stock) e a mesma senha.'),
        h('li', {}, 'O e-mail atual recebe um aviso da troca, com um link para desfazer se não tiver sido você.')
      ),
      locked
        ? h('label', { class: 'check-line' }, understood, ' Entendi: vou atualizar as listas antes de confirmar.')
        : null,
      errorEl
    ),
    actions: [h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'), send]
  });
  (prefill ? password || send : newEmail).focus();
}
