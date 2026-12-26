// ---------- Vibração leve ao confirmar (Android e iPhone) ----------
// Android: API de vibração. iPhone (iOS 18 ou mais novo): o interruptor nativo
// <input type="checkbox" switch> dá um "toque" leve quando é acionado; usamos um invisível.
// Precisa ser chamado direto no toque da pessoa (não depois de esperar o banco).
export function haptic(kind = 'leve') {
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'erro' ? [30, 60, 30] : 12);
      return;
    }
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.append(input);
    document.head.append(label);
    label.click();
    label.remove();
  } catch {
    /* sem vibração neste aparelho */
  }
}
