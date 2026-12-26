import { busy } from '../../components/busy.js';
import { $ } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { state } from '../../lib/state.js';
import { passwordProblem } from '../auth/accounts.js';
import { friendlyError } from '../auth/authErrors.js';
import { sendWithFallback } from '../auth/verification.js';

export async function onChangePassword(event) {
  event.preventDefault();
  const errorEl = $('#password-error');
  errorEl.textContent = '';
  const current = $('#pw-current').value;
  const next = $('#pw-new').value;
  const problem = passwordProblem(next);
  if (!current) {
    errorEl.textContent = 'Digite a senha atual.';
    return;
  }
  if (problem) {
    errorEl.textContent = problem;
    return;
  }
  const { A } = state.fb;
  if (!state.user.providerData?.some((p) => p.providerId === 'password')) {
    errorEl.textContent = 'Sua conta ainda não tem senha. Use "Esqueci minha senha" para receber um link e criar uma.';
    return;
  }
  await busy(event.submitter, async () => {
    try {
      const cred = A.EmailAuthProvider.credential(state.user.email, current);
      await A.reauthenticateWithCredential(state.user, cred);
      await A.updatePassword(state.user, next);
      $('#form-password').reset();
      $('#pw-username').value = state.profile?.username || state.user.email;
      toast('Senha trocada.', 'success');
    } catch (error) {
      errorEl.textContent =
        error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password'
          ? 'A senha atual está errada. Se não lembra, use "Esqueci minha senha".'
          : friendlyError(error);
    }
  });
}

// "Esqueci minha senha" em Minha conta: manda o link de troca para o e-mail da conta
const maskEmail = (email) => {
  const [user, domain] = String(email).split('@');
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(3, user.length - 2))}@${domain}`;
};

let resetCooldown = null;

export async function onForgotInside() {
  const btn = $('#pw-forgot');
  const errorEl = $('#password-error');
  const okEl = $('#password-ok');
  errorEl.textContent = '';
  okEl.textContent = '';
  const email = state.user?.email;
  if (!email) return;
  let sent = false;
  await busy(btn, async () => {
    try {
      await sendWithFallback((settings) => state.fb.A.sendPasswordResetEmail(state.fb.auth, email, settings));
      okEl.textContent = `Enviamos um link para ${maskEmail(email)}. Abra o e-mail e escolha a senha nova (veja também o spam).`;
      sent = true;
    } catch (error) {
      errorEl.textContent = friendlyError(error);
    }
  });
  if (!sent) return;
  // Espera 60 segundos antes de deixar pedir de novo
  let left = 60;
  btn.disabled = true;
  clearInterval(resetCooldown);
  const tick = () => {
    btn.textContent = `Reenviar em ${left}s`;
  };
  tick();
  resetCooldown = setInterval(() => {
    left -= 1;
    if (left > 0) {
      tick();
      return;
    }
    clearInterval(resetCooldown);
    btn.disabled = false;
    btn.textContent = 'Reenviar o e-mail';
  }, 1000);
}
