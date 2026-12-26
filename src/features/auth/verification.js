import { showError } from '../../app/boot.js';
import { busy } from '../../components/busy.js';
import { $ } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { logError, reportError } from '../../lib/errorLog.js';
import { state } from '../../lib/state.js';
import { handleAuth } from './session.js';

export function startVerifyPolling() {
  const check = async (manual = false) => {
    const user = state.fb.auth.currentUser;
    if (!user) return;
    try {
      await user.reload();
      if (user.emailVerified) {
        stopVerifyPolling();
        await user.getIdToken(true); // atualiza o token com email_verified = true
        await handleAuth(user).catch((error) => showError(error));
      } else if (manual) {
        $('#verify-status').textContent =
          'Ainda não recebemos a confirmação. Clique no link do e-mail e tente de novo.';
      }
    } catch (error) {
      if (manual) reportError(error);
    }
  };
  state.verifyCheck = check;
  state.verifyTimer = setInterval(() => check(false), 4000);
}

export function stopVerifyPolling() {
  if (state.verifyTimer) clearInterval(state.verifyTimer);
  state.verifyTimer = null;
}

// ---------- Envio dos e-mails (confirmação e nova senha) ----------
// Tenta com o link de volta para o site; se o Firebase recusar esse endereço
// (domínio não autorizado), envia de novo sem ele, usando a página padrão do Firebase.
const CONTINUE_URL_ERRORS = [
  'auth/unauthorized-continue-uri',
  'auth/invalid-continue-uri',
  'auth/missing-continue-uri',
  'auth/unauthorized-domain'
];

export async function sendWithFallback(send) {
  try {
    await send(actionSettings());
  } catch (error) {
    if (!CONTINUE_URL_ERRORS.includes(error.code)) throw error;
    console.warn('[inventário] link de retorno recusado, enviando sem ele:', error.code);
    await send(undefined);
  }
}

export function setVerifyStatus(text, tone = '') {
  const el = $('#verify-status');
  el.textContent = text;
  el.className = `verify-status ${tone}`;
}

export async function sendVerificationEmail(user) {
  const { A } = state.fb;
  try {
    await sendWithFallback((settings) => A.sendEmailVerification(user, settings));
    const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date());
    setVerifyStatus(
      `E-mail enviado às ${hora}. Pode levar alguns minutos para chegar. Esta tela continua sozinha quando o e-mail for confirmado.`,
      'ok'
    );
    lockResend(60);
    return true;
  } catch (error) {
    console.warn('[inventário] falha ao enviar confirmação:', error.code, error.message);
    logError(error.code || 'email-falhou', error.message, 'confirmar-email');
    unlockResend();
    setVerifyStatus(
      error.code === 'auth/too-many-requests'
        ? 'Foram muitos envios seguidos. Espere alguns minutos e clique em "Reenviar e-mail".'
        : 'Não conseguimos enviar o e-mail agora. Clique em "Reenviar e-mail". Se continuar, fale com o administrador.',
      'bad'
    );
    return false;
  }
}

function actionSettings() {
  return { url: location.origin + location.pathname, handleCodeInApp: false };
}

let resendTimer = null;

export function unlockResend() {
  clearInterval(resendTimer);
  resendTimer = null;
  const button = $('#verify-resend');
  button.disabled = false;
  button.textContent = 'Reenviar e-mail';
}

function lockResend(seconds) {
  const button = $('#verify-resend');
  clearInterval(resendTimer);
  let left = seconds;
  button.disabled = true;
  button.textContent = `Reenviar em ${left}s`;
  resendTimer = setInterval(() => {
    left -= 1;
    button.textContent = `Reenviar em ${left}s`;
    if (left <= 0) {
      clearInterval(resendTimer);
      button.disabled = false;
      button.textContent = 'Reenviar e-mail';
    }
  }, 1000);
}

export async function onResendVerification(event) {
  const user = state.fb.auth.currentUser;
  if (!user) return;
  await busy(event.currentTarget, async () => {
    setVerifyStatus('Enviando…');
    if (await sendVerificationEmail(user)) toast('E-mail reenviado.', 'success');
  });
  // busy() reativa o botão; se o envio deu certo, a contagem volta a travá-lo
  if (resendTimer && $('#verify-status').classList.contains('ok')) lockResend(60);
}
