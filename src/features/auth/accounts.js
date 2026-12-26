import { $ } from '../../components/dom.js';
import { ADMIN_EMAILS, DEV_EMAILS } from '../../config.js';
import { state } from '../../lib/state.js';

export const isAdminEmail = (email) =>
  ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(String(email || '').toLowerCase());

// Setor exclusivo: só o Dev coloca alguém nele (as regras do servidor garantem)
export const DEV_SECTOR = 'Desenvolvedor';

// Setor da TI: quem está nele (e já foi liberado) atende os chamados. Só admin coloca ou tira alguém.
export const TI_SECTOR = 'Tecnologia (TI)';

export const sectorOptions = () =>
  Array.from($('#reg-sector').options)
    .filter((o) => o.value)
    .map((o) => o.value);
export const isDevEmail = (email) => DEV_EMAILS.map((e) => e.toLowerCase()).includes(String(email || '').toLowerCase());

// ---------- Usuário no padrão nome.stock ----------
export const USERNAME_RE = /^[a-z0-9]{2,20}\.stock$/;

// Aceita "Juan.STOCK", " juan.stock " ou só "juan" e devolve "juan.stock".
export function normalizeUsername(value) {
  let text = String(value || '')
    .trim()
    .toLowerCase();
  if (/^[a-z0-9]+$/.test(text)) text += '.stock';
  return text;
}

export function usernameProblem(username) {
  if (!username) return 'Digite um usuário.';
  if (!USERNAME_RE.test(username))
    return 'Use o formato nome.stock, com 2 a 20 letras minúsculas ou números antes do ponto, sem acento nem espaço.';
  return '';
}

export function suggestUsername(user) {
  const base = String(user.displayName || user.email.split('@')[0] || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)[0]
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);
  return base.length >= 2 ? `${base}.stock` : '';
}

// Ocupado = reservado por outra pessoa. A reserva da própria pessoa (fica depois de um reset) não conta.
export async function usernameTaken(username, uid) {
  const { F, db } = state.fb;
  const snap = await F.getDoc(F.doc(db, 'usernames', username));
  return snap.exists() && snap.data().uid !== uid;
}

// Dados guardados quando um admin resetou o perfil desta pessoa (ou null)
export async function readResetData(uid) {
  const { F, db } = state.fb;
  try {
    const snap = await F.getDoc(F.doc(db, 'resets', uid));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

// E-mail do login de um nome.stock. Se a pessoa pediu para trocar o e-mail, vem também o novo
// (pendingEmail): ele passa a valer assim que ela clica no link de confirmação.
export async function usernameEntry(username) {
  const { F, db } = state.fb;
  try {
    const snap = await F.getDoc(F.doc(db, 'usernames', username));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

export const BAD_LOGIN = [
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-login-credentials'
];
export const hasPassword = (user) => Boolean(user?.providerData?.some((p) => p.providerId === 'password'));

// Liga uma senha à conta que entrou pelo Google (assim ela também entra com nome.stock + senha).
export async function addPasswordToAccount(user, password) {
  const { A } = state.fb;
  try {
    await A.linkWithCredential(user, A.EmailAuthProvider.credential(user.email, password));
  } catch (error) {
    if (error.code === 'auth/provider-already-linked') return;
    if (error.code === 'auth/requires-recent-login') {
      throw Object.assign(new Error('relogin'), {
        userMessage: 'Por segurança, saia e entre de novo com o Google antes de criar a senha.'
      });
    }
    throw error;
  }
}

export function readNewPassword(prefix, errorEl) {
  const password = $(`#${prefix}-password`).value;
  const password2 = $(`#${prefix}-password2`).value;
  const problem = passwordProblem(password);
  if (problem) {
    errorEl.textContent = problem;
    return null;
  }
  if (password !== password2) {
    errorEl.textContent = 'As duas senhas estão diferentes.';
    return null;
  }
  return password;
}

// Aproveita a parte antes do ponto: "juan.antigo" vira "juan.stock"
export const newFormatUsername = (old) => {
  const username = normalizeUsername(String(old || '').split('.')[0]);
  return USERNAME_RE.test(username) ? username : '';
};

export function passwordProblem(password) {
  if (password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return 'Use letras e números na senha.';
  return '';
}
