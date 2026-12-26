import { busy } from '../components/busy.js';
import { $ } from '../components/dom.js';
import { handleAuth } from '../features/auth/session.js';
import { listenConfig } from '../features/dev/devMode.js';
import { logError } from '../lib/errorLog.js';
import { initFirebase } from '../lib/firebase.js';
import { state } from '../lib/state.js';
import { showView } from './views.js';

export let bootTimer = null;

export async function boot() {
  state.fb = await initFirebase();
  listenConfig();
  state.fb.A.onAuthStateChanged(state.fb.auth, (user) => handleAuth(user).catch((error) => showError(error)));
}

// ---------- Nunca ficar preso na tela "Abrindo inventário" ----------
export function watchBoot() {
  clearTimeout(bootTimer);
  bootTimer = setTimeout(() => {
    if (document.body.dataset.view === 'boot') showError({ code: 'timeout' }, 'TEMPO');
  }, 20000);
}

const ERROR_CODES = {
  'permission-denied': 'PERM',
  unavailable: 'REDE',
  'auth/network-request-failed': 'REDE',
  'failed-precondition': 'BANCO',
  'not-found': 'BANCO',
  'deadline-exceeded': 'REDE',
  timeout: 'TEMPO'
};

export function showError(error, fallback = 'ERRO') {
  clearTimeout(bootTimer);
  // Detalhe técnico só no console; a tela mostra um código curto para repassar ao administrador.
  console.error('[inventário] falha ao abrir:', error?.code || '', error?.message || error);
  const code = ERROR_CODES[error?.code] || fallback;
  logError(error?.code || code, error?.message || '', 'abrir-sistema');
  $('#error-code').textContent = code;
  $('#error-text').textContent =
    code === 'REDE' || code === 'TEMPO'
      ? 'A conexão com o servidor não respondeu. Verifique a internet e tente de novo. Se continuar, avise o administrador do sistema informando o código abaixo.'
      : 'O servidor recusou a abertura do inventário. Tente de novo; se continuar, avise o administrador do sistema informando o código abaixo.';
  showView('error');
}

export async function retryOpen(event) {
  if (!state.fb) {
    location.reload();
    return;
  }
  await busy(event.currentTarget, async () => {
    try {
      await handleAuth(state.fb.auth.currentUser);
    } catch (error) {
      showError(error);
    }
  });
}
