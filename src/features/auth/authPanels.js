import { PANEL_HASH, PANEL_TITLES, setHash, setTitle, showView } from '../../app/views.js';
import { $, $$ } from '../../components/dom.js';
import { state } from '../../lib/state.js';
import { signOutNow } from './session.js';
import { stopVerifyPolling } from './verification.js';

export async function goToLogin() {
  stopVerifyPolling();
  if (state.fb?.auth.currentUser) {
    await signOutNow(); // a mudança de sessão já mostra a tela de login
    return;
  }
  showAuthPanel('login');
  showView('auth');
}

export function showAuthPanel(panel) {
  for (const el of $$('.auth-panel')) el.classList.toggle('hidden', el.id !== `panel-${panel}`);
  for (const el of $$('.form-error, .form-ok', $('#view-auth'))) el.textContent = '';
  const first = $(`#panel-${panel} input`);
  if (document.body.dataset.view === 'auth') {
    setHash(PANEL_HASH[panel]);
    setTitle(PANEL_TITLES[panel]);
  }
  if (first && document.body.dataset.view === 'auth') first.focus();
}
