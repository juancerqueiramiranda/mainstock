import { showView } from '../../app/views.js';
import { busy } from '../../components/busy.js';
import { $ } from '../../components/dom.js';
import { state } from '../../lib/state.js';
import {
  BAD_LOGIN,
  USERNAME_RE,
  normalizeUsername,
  passwordProblem,
  usernameEntry,
  usernameProblem,
  usernameTaken
} from './accounts.js';
import { friendlyError } from './authErrors.js';
import { savePending } from './pendingSignup.js';
import { sendVerificationEmail, sendWithFallback, setVerifyStatus } from './verification.js';

export async function onLogin(event) {
  event.preventDefault();
  const errorEl = $('#login-error');
  errorEl.textContent = '';
  const username = normalizeUsername($('#login-user').value);
  const password = $('#login-password').value;
  if (!username || !password) {
    errorEl.textContent = 'Preencha usuário e senha.';
    return;
  }
  if (!USERNAME_RE.test(username)) {
    errorEl.textContent = 'Digite seu usuário no formato nome.stock.';
    return;
  }
  const button = event.submitter;
  await busy(button, async () => {
    const { A, auth } = state.fb;
    try {
      const entry = await usernameEntry(username);
      // Mesma mensagem para usuário inexistente e senha errada: não revela quem tem conta.
      if (!entry?.email) {
        errorEl.textContent = 'Usuário ou senha incorretos.';
        return;
      }
      await A.setPersistence(
        auth,
        $('#login-remember').checked ? A.browserLocalPersistence : A.browserSessionPersistence
      );
      try {
        await A.signInWithEmailAndPassword(auth, entry.email, password);
      } catch (error) {
        // A pessoa confirmou a troca de e-mail e ainda não entrou desde então: o login já é pelo novo
        if (!entry.pendingEmail || !BAD_LOGIN.includes(error.code)) throw error;
        await A.signInWithEmailAndPassword(auth, entry.pendingEmail, password);
      }
      $('#login-password').value = '';
    } catch (error) {
      errorEl.textContent = friendlyError(error);
    }
  });
}

export async function onRegister(event) {
  event.preventDefault();
  const errorEl = $('#register-error');
  errorEl.textContent = '';
  const name = $('#reg-name').value.trim();
  const username = normalizeUsername($('#reg-user').value);
  const sector = $('#reg-sector').value;
  const email = $('#reg-email').value.trim();
  const password = $('#reg-password').value;
  const password2 = $('#reg-password2').value;
  if (!name || !username || !email || !password) {
    errorEl.textContent = 'Preencha todos os campos.';
    return;
  }
  const userProblem = usernameProblem(username);
  if (userProblem) {
    errorEl.textContent = userProblem;
    return;
  }
  if (!sector) {
    errorEl.textContent = 'Escolha o seu setor.';
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errorEl.textContent = 'Digite um e-mail válido.';
    return;
  }
  const problem = passwordProblem(password);
  if (problem) {
    errorEl.textContent = problem;
    return;
  }
  if (password !== password2) {
    errorEl.textContent = 'As duas senhas estão diferentes.';
    return;
  }

  await busy(event.submitter, async () => {
    const { A, auth } = state.fb;
    try {
      if (await usernameTaken(username)) {
        errorEl.textContent = `O usuário ${username} já está em uso. Escolha outro.`;
        return;
      }
      await A.setPersistence(auth, A.browserSessionPersistence);
      const cred = await A.createUserWithEmailAndPassword(auth, email, password);
      // O usuário é reservado assim que o e-mail for confirmado (as regras exigem e-mail confirmado).
      savePending(cred.user.uid, { name: name.slice(0, 80), username, sector });
      await A.updateProfile(cred.user, { displayName: name.slice(0, 80) });
      $('#form-register').reset();
      $('#verify-email').textContent = cred.user.email;
      showView('verify');
      setVerifyStatus('Enviando o e-mail de confirmação…');
      await sendVerificationEmail(cred.user);
    } catch (error) {
      errorEl.textContent = friendlyError(error);
    }
  });
}

export async function onForgot(event) {
  event.preventDefault();
  $('#forgot-error').textContent = '';
  $('#forgot-ok').textContent = '';
  const typed = $('#forgot-email').value.trim();
  if (!typed) {
    $('#forgot-error').textContent = 'Digite seu usuário ou e-mail.';
    return;
  }
  await busy(event.submitter, async () => {
    try {
      const entry = typed.includes('@') ? { email: typed } : await usernameEntry(normalizeUsername(typed));
      // Com troca de e-mail em andamento, manda para os dois: só chega no que for o login atual
      for (const email of [entry?.email, entry?.pendingEmail].filter(Boolean)) {
        await sendWithFallback((settings) => state.fb.A.sendPasswordResetEmail(state.fb.auth, email, settings));
      }
    } catch (error) {
      if (!['auth/user-not-found', 'auth/invalid-email'].includes(error.code)) {
        $('#forgot-error').textContent = friendlyError(error);
        return;
      }
    }
    // Mesma mensagem com ou sem conta: não revela quem está cadastrado.
    $('#forgot-ok').textContent =
      'Se existir uma conta com esses dados, o link chega no e-mail cadastrado em alguns minutos.';
  });
}
