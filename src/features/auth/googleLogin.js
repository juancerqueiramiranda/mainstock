import { busy } from '../../components/busy.js';
import { $, h } from '../../components/dom.js';
import { closeModal, openModal } from '../../components/modal.js';
import { logError } from '../../lib/errorLog.js';
import { state } from '../../lib/state.js';
import { friendlyError } from './authErrors.js';

// ---------- Login com Google (popup: funciona no GitHub Pages e no app instalado) ----------
// Dentro do programa de Windows (Tauri) o Google não permite login na janela.
export const isDesktopApp = () => typeof window.__TAURI_INTERNALS__?.invoke === 'function';

let desktopAttempt = 0;

async function desktopGoogleLogin(errorEl) {
  const attempt = ++desktopAttempt;
  openModal({
    title: 'Continue no navegador',
    body: h(
      'div',
      { class: 'desktop-wait' },
      h('div', { class: 'spinner', 'aria-hidden': 'true' }),
      h('p', {}, 'Abrimos o seu navegador para você entrar com o Google. Escolha sua conta lá.'),
      h('p', { class: 'muted small' }, 'Depois é só voltar para cá: o programa entra sozinho.')
    ),
    actions: [
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost',
          onclick: () => {
            desktopAttempt++;
            closeModal();
          }
        },
        'Cancelar'
      )
    ],
    onClose: () => {
      if (attempt === desktopAttempt) desktopAttempt++;
    }
  });
  try {
    const token = await window.__TAURI_INTERNALS__.invoke('google_login');
    if (attempt !== desktopAttempt) return; // cancelado aqui no programa
    const { A, auth } = state.fb;
    await A.setPersistence(
      auth,
      $('#login-remember').checked ? A.browserLocalPersistence : A.browserSessionPersistence
    );
    await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(token));
    closeModal();
  } catch (error) {
    if (attempt !== desktopAttempt) return;
    closeModal();
    const code = typeof error === 'string' ? error : error?.code;
    errorEl.textContent =
      code === 'cancelled'
        ? 'Login com Google cancelado.'
        : code === 'timeout'
          ? 'O tempo para entrar acabou. Clique em "Entrar com Google" de novo.'
          : typeof error === 'string'
            ? 'Não foi possível entrar com o Google agora. Tente de novo.'
            : friendlyError(error);
    if (typeof error === 'string') console.warn('[inventário] login pelo navegador:', error);
    if (!['cancelled'].includes(code))
      logError(code || 'login-programa', typeof error === 'string' ? error : error?.message, 'login-google-programa');
  }
}

export async function onGoogle(event, errorEl) {
  errorEl.textContent = '';
  if (isDesktopApp()) {
    await desktopGoogleLogin(errorEl);
    return;
  }
  await busy(event.currentTarget, async () => {
    const { A, auth } = state.fb;
    try {
      const remember = $('#login-remember').checked;
      await A.setPersistence(auth, remember ? A.browserLocalPersistence : A.browserSessionPersistence);
      const provider = new A.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await A.signInWithPopup(auth, provider);
    } catch (error) {
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(error.code)) {
        errorEl.textContent = 'Login com Google cancelado.';
        return;
      }
      errorEl.textContent = friendlyError(error);
    }
  });
}
