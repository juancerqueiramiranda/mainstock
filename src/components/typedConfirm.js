import { reportError } from '../lib/errorLog.js';
import { h } from './dom.js';
import { field } from './field.js';
import { closeModal, openModal } from './modal.js';

// ---------- Resetar perfil e excluir conta ----------
// Confirmação do mesmo jeito do reset do sistema: só libera o botão depois de digitar a palavra.
export function typedConfirm({ title, intro, items, word, confirmLabel, run }) {
  const typed = h('input', {
    type: 'text',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: word,
    'aria-label': `Digite ${word} para confirmar`
  });
  const go = h('button', { type: 'button', class: 'btn btn-danger', disabled: true }, confirmLabel);
  const progress = h('p', { class: 'muted small', 'aria-live': 'polite' });
  typed.addEventListener('input', () => {
    go.disabled = typed.value.trim().toUpperCase() !== word;
  });
  go.addEventListener('click', async () => {
    go.disabled = true;
    typed.disabled = true;
    progress.textContent = 'Aplicando…';
    try {
      await run();
      closeModal();
    } catch (error) {
      progress.textContent = '';
      typed.disabled = false;
      go.disabled = false;
      reportError(error);
    }
  });
  openModal({
    title,
    body: h(
      'div',
      { class: 'stack-form' },
      h('p', {}, intro),
      h(
        'ul',
        { class: 'confirm-list' },
        items.map((text) => h('li', {}, text))
      ),
      field(`Digite ${word} para confirmar`, typed),
      progress
    ),
    actions: [h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'), go]
  });
}
