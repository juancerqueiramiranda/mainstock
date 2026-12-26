import { retryOpen } from '../../app/boot.js';
import { setAccount, setMenu } from '../../app/shell.js';
import { busy } from '../../components/busy.js';
import { $, $$ } from '../../components/dom.js';
import { confirmDialog } from '../../components/modal.js';
import { isMobileDevice } from '../../lib/device.js';
import { state } from '../../lib/state.js';
import { normalizeUsername, passwordProblem } from './accounts.js';
import { goToLogin, showAuthPanel } from './authPanels.js';
import { onGoogle } from './googleLogin.js';
import { onForgot, onLogin, onRegister } from './login.js';
import { onChooseUsername, onCreatePassword } from './onboarding.js';
import { signOutNow } from './session.js';
import { onResendVerification } from './verification.js';

export function bindAuthEvents() {
  $('#form-login').addEventListener('submit', onLogin);
  $('#form-register').addEventListener('submit', onRegister);
  $('#form-forgot').addEventListener('submit', onForgot);
  $('#form-username').addEventListener('submit', onChooseUsername);
  $('#form-create-password').addEventListener('submit', onCreatePassword);
  $('#login-google').addEventListener('click', (e) => onGoogle(e, $('#login-error')));
  $('#register-google').addEventListener('click', (e) => onGoogle(e, $('#register-error')));
  for (const id of ['#reg-user', '#un-user']) {
    $(id).addEventListener('blur', (e) => {
      if (e.target.value.trim()) e.target.value = normalizeUsername(e.target.value);
    });
  }
  $('#verify-resend').addEventListener('click', onResendVerification);
  $('#verify-check').addEventListener('click', (e) => busy(e.currentTarget, () => state.verifyCheck?.(true)));
  for (const btn of $$('[data-panel]')) btn.addEventListener('click', () => showAuthPanel(btn.dataset.panel));
  // Dentro do sistema, Sair pede confirmação (nas telas de espera/bloqueio sai direto)
  for (const btn of $$('[data-signout]'))
    btn.addEventListener('click', async () => {
      if (btn.closest('#view-app')) {
        setAccount(false);
        const ok = await confirmDialog({
          title: 'Sair do sistema',
          message: 'Você quer sair mesmo?',
          confirmLabel: 'Sair',
          cancelLabel: 'Voltar',
          danger: true
        });
        if (!ok) return;
        setMenu(false);
      }
      signOutNow();
    });
  for (const btn of $$('.pass-toggle')) {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Ocultar' : 'Mostrar';
      btn.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
    });
  }
  $('#reg-password').addEventListener('input', (e) => {
    const problem = e.target.value ? passwordProblem(e.target.value) : '';
    const hint = $('#reg-strength');
    hint.textContent = problem || (e.target.value ? 'Senha ok.' : 'Pelo menos 8 caracteres, com letras e números.');
    hint.classList.toggle('ok', Boolean(e.target.value) && !problem);
  });

  if (isMobileDevice()) $('#login-remember-label').textContent = 'Manter conectado neste aparelho';
  // Logo: sempre volta para a tela de login (dentro do sistema, pede confirmação antes de sair)
  for (const btn of $$('[data-go-login]')) btn.addEventListener('click', goToLogin);
  $('#brand-home').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Voltar para a tela de login',
      message: 'Você vai sair da sua conta. Para entrar de novo, use seu usuário e senha ou o Google.',
      confirmLabel: 'Sair e ir para o login'
    });
    if (ok) goToLogin();
  });
  $('#error-retry').addEventListener('click', retryOpen);
}
