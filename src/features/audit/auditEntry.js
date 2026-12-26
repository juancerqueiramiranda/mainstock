import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';

// Anota no histórico sem travar a tela se a gravação falhar.
export async function logAudit(action, detail) {
  try {
    const { F, db } = state.fb;
    await F.addDoc(F.collection(db, 'audit'), auditEntry(action, detail));
  } catch {
    /* o histórico é opcional aqui */
  }
}

export function auditEntry(action, detail) {
  return {
    action,
    detail: String(detail).slice(0, 300),
    actorUid: state.user.uid,
    actorName: myName(),
    at: state.fb.F.serverTimestamp()
  };
}
