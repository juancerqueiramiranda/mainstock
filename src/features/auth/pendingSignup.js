const pendingKey = (uid) => `inv_cadastro_${uid}`;

export function savePending(uid, data) {
  try {
    localStorage.setItem(pendingKey(uid), JSON.stringify(data));
  } catch {
    /* sem armazenamento */
  }
}
export function readPending(uid) {
  try {
    return JSON.parse(localStorage.getItem(pendingKey(uid)) || 'null');
  } catch {
    return null;
  }
}
export function clearPending(uid) {
  try {
    localStorage.removeItem(pendingKey(uid));
  } catch {
    /* sem armazenamento */
  }
}
