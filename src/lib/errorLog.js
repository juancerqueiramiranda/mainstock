import { toast } from '../components/toast.js';
import { friendlyError } from '../features/auth/authErrors.js';
import { isDesktopApp } from '../features/auth/googleLogin.js';
import { state } from './state.js';
import { APP_VERSION } from './version.js';

export function reportError(error, where) {
  console.error(error);
  if (state.config?.maintenance && error?.code === 'permission-denied' && state.realLevel < 5) return; // a tela de manutenção já explica
  if (error?.code === 'permission-denied' && state.realLevel >= 5) {
    // Para o Dev, explica a causa provável em vez da mensagem genérica
    toast(
      `O servidor recusou (${where || state.section}). As regras do Firebase devem estar desatualizadas: cole o firestore.rules novo em Firestore → Regras e publique.`,
      'error'
    );
  } else {
    toast(friendlyError(error), 'error');
  }
  logError(error?.code || 'erro', error?.message || String(error), where || state.section);
}

// ---------- Registro automático de erros (só o Dev vê) ----------
const loggedRecently = new Map();

let loggedCount = 0;

export const recentErrors = []; // últimos erros desta sessão, vão junto quando a pessoa abre um chamado

export function logError(code, message, where) {
  try {
    const user = state.fb?.auth.currentUser;
    if (!user || loggedCount >= 30) return;
    const key = `${code}|${where}`;
    if (Date.now() - (loggedRecently.get(key) || 0) < 60000) return; // não repete o mesmo erro em menos de 1 min
    loggedRecently.set(key, Date.now());
    recentErrors.unshift(`${code}: ${String(message || '').slice(0, 120)}`);
    recentErrors.length = Math.min(recentErrors.length, 4);
    loggedCount += 1;
    const { F, db } = state.fb;
    F.addDoc(F.collection(db, 'errors'), {
      code: String(code || 'erro').slice(0, 80),
      message: String(message || '').slice(0, 400),
      where: String(where || document.body.dataset.view || '').slice(0, 60),
      env: isDesktopApp() ? 'programa' : window.matchMedia('(display-mode: standalone)').matches ? 'app' : 'navegador',
      version: APP_VERSION,
      ua: navigator.userAgent.slice(0, 220),
      uid: user.uid,
      email: String(user.email || '').slice(0, 120),
      username: String(state.profile?.username || '').slice(0, 40),
      at: F.serverTimestamp()
    }).catch(() => {});
  } catch {
    /* registrar erro nunca pode quebrar o sistema */
  }
}

window.addEventListener('error', (e) =>
  logError('js-erro', `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`, 'global')
);
window.addEventListener('unhandledrejection', (e) =>
  logError(e.reason?.code || 'promessa-rejeitada', e.reason?.message || String(e.reason), 'global')
);
