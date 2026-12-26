import { closeSelectList } from './customSelect.js';
import { $, clear, h } from './dom.js';

// ---------- Janelas (usa <dialog> nativo: foco preso e tecla Esc) ----------
export function openModal({ title, body, actions = [], wide = false, onClose }) {
  const dialog = $('#modal');
  dialog.classList.toggle('wide', wide);
  const closeBtn = h(
    'button',
    { type: 'button', class: 'icon-btn', 'aria-label': 'Fechar', onclick: () => closeModal() },
    '✕'
  );
  clear(
    dialog,
    h('div', { class: 'modal-head' }, h('h2', { id: 'modal-title' }, title), closeBtn),
    h('div', { class: 'modal-body' }, body),
    actions.length ? h('div', { class: 'modal-actions' }, actions) : null
  );
  dialog.setAttribute('aria-labelledby', 'modal-title');
  dialog._onClose = onClose;
  if (!dialog.open) dialog.showModal();
  const first = dialog.querySelector('input:not([type=hidden]):not([disabled]), select, textarea');
  if (first) first.focus();
  return dialog;
}

export function closeModal() {
  closeSelectList();
  const dialog = $('#modal');
  if (dialog.open) dialog.close();
}

export function initModal() {
  const dialog = $('#modal');
  dialog.addEventListener('close', () => {
    if (typeof dialog._onClose === 'function') dialog._onClose();
    dialog._onClose = null;
  });
  // Só fecha clicando no fundo escuro quando o clique COMEÇA e TERMINA nele.
  // Selecionar um texto dentro da janela e soltar o mouse fora dela não fecha mais.
  let pressedOnBackdrop = false;
  dialog.addEventListener('pointerdown', (event) => {
    pressedOnBackdrop = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    const close = pressedOnBackdrop && event.target === dialog;
    pressedOnBackdrop = false;
    if (close) closeModal();
  });
}

export function confirmDialog({
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false
}) {
  return new Promise((resolve) => {
    let answered = false;
    const finish = (value) => {
      if (answered) return;
      answered = true;
      closeModal();
      resolve(value);
    };
    openModal({
      title,
      body: h('p', { class: 'confirm-text' }, message),
      actions: [
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => finish(false) }, cancelLabel),
        h(
          'button',
          { type: 'button', class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, onclick: () => finish(true) },
          confirmLabel
        )
      ],
      onClose: () => finish(false)
    });
  });
}
