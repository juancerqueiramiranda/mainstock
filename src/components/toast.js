import { $, h } from './dom.js';

// ---------- Avisos rápidos ----------
export function toast(message, type = 'info') {
  const region = $('#toasts');
  const item = h('div', { class: `toast toast-${type}`, role: type === 'error' ? 'alert' : 'status' }, message);
  region.append(item);
  setTimeout(() => item.classList.add('leaving'), 4200);
  setTimeout(() => item.remove(), 4600);
}
