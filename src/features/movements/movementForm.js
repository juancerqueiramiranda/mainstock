import { applyMovement } from './movementRules.js';
import { busy } from '../../components/busy.js';
import { h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { haptic } from '../../components/haptic.js';
import { closeModal, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { fmtDay } from '../../lib/dates.js';
import { fmtNum } from '../../lib/format.js';
import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { friendlyError } from '../auth/authErrors.js';
import { mergeMessage, mergedExpiry } from '../products/expiry.js';
import { validityField } from '../products/expiryField.js';
import { intOrNull } from '../products/productForm.js';

export function openMovement(p, type) {
  if (state.level < 2 || (type === 'ajuste' && state.level < 3)) return;
  const titles = { entrada: 'Registrar entrada', saida: 'Registrar saída', ajuste: 'Contagem de estoque' };
  const qtyLabel = {
    entrada: 'Quantidade que chegou',
    saida: 'Quantidade que saiu',
    ajuste: 'Quantidade contada na prateleira'
  };
  const notePh = {
    entrada: 'Ex.: Nota fiscal 1234',
    saida: 'Ex.: Financeiro, para a Ana',
    ajuste: 'Ex.: Inventário de fim de ano'
  };

  const qty = h('input', {
    type: 'number',
    min: type === 'ajuste' ? 0 : 1,
    max: type === 'saida' ? p.quantity : 1000000000,
    step: 1,
    required: true,
    inputmode: 'numeric',
    value: type === 'ajuste' ? p.quantity : ''
  });
  // Entrada: validade do que chegou. Produto com validade já mostra o campo; sem validade, fica atrás de um link.
  const validity = type === 'entrada' ? validityField('') : null;
  const validityNote = h('p', { class: 'muted small validity-merge', 'aria-live': 'polite' });
  const validityBox = validity
    ? h(
        'div',
        { class: p.expiresAt ? '' : 'hidden' },
        field(
          'Validade do que chegou',
          validity.wrap,
          p.expiresAt
            ? `Hoje o produto está marcado com ${fmtDay(p.expiresAt)}. Deixe em branco se for a mesma.`
            : 'Opcional.'
        ),
        validityNote
      )
    : null;
  const validityLink =
    validity && !p.expiresAt
      ? h(
          'button',
          {
            type: 'button',
            class: 'link small made-link',
            onclick: () => {
              validityBox.classList.remove('hidden');
              validityLink.classList.add('hidden');
              validity.text.focus();
            }
          },
          '+ Informar validade'
        )
      : null;
  // Explica qual data o produto vai mostrar depois da entrada
  const explainMerge = () => {
    validityNote.textContent = mergeMessage(p, validity.peek());
  };
  if (validity) {
    validity.text.addEventListener('input', explainMerge);
    validity.text.addEventListener('change', explainMerge);
  }
  const note = h('input', { type: 'text', maxlength: 200, placeholder: notePh[type] });
  const preview = h('p', { class: 'move-preview', 'aria-live': 'polite' });
  const errorEl = h('p', { class: 'form-error', role: 'alert' });

  const updatePreview = () => {
    const n = intOrNull(qty.value);
    if (n === null) {
      preview.textContent = `Estoque atual: ${fmtNum(p.quantity)} ${p.unit || 'un'}`;
      return;
    }
    const after = type === 'entrada' ? p.quantity + n : type === 'saida' ? p.quantity - n : n;
    preview.textContent = `Estoque: ${fmtNum(p.quantity)} → ${fmtNum(after)} ${p.unit || 'un'}`;
    preview.classList.toggle('bad', after < 0);
  };
  qty.addEventListener('input', updatePreview);
  updatePreview();

  const form = h(
    'form',
    { class: 'stack-form', novalidate: true, onsubmit: (e) => saveMovement(e, p, type, qty, note, errorEl, validity) },
    h('p', { class: 'move-product' }, h('strong', {}, p.name), p.code ? ` · ${p.code}` : ''),
    field(qtyLabel[type], qty),
    validityBox,
    validityLink,
    field(type === 'saida' ? 'Para onde / para quem' : 'Observação', note),
    preview,
    errorEl,
    h(
      'div',
      { class: 'modal-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'),
      h('button', { type: 'submit', class: `btn ${type === 'saida' ? 'btn-out-solid' : 'btn-primary'}` }, titles[type])
    )
  );

  openModal({ title: titles[type], body: form });
}

async function saveMovement(event, p, type, qtyInput, noteInput, errorEl, validity = null) {
  event.preventDefault();
  errorEl.textContent = '';
  const n = intOrNull(qtyInput.value);
  if (n === null || (type !== 'ajuste' && n === 0)) {
    haptic('erro');
    errorEl.textContent = 'Digite uma quantidade válida.';
    return;
  }
  const incoming = validity ? validity.read() : '';
  if (incoming === null) {
    haptic('erro');
    errorEl.textContent = 'Não entendi a validade. Digite assim: 31/03/2027 ou 03/2027 (ou deixe em branco).';
    return;
  }
  haptic();

  await busy(event.submitter, async () => {
    try {
      await registerMovement(p, type, n, noteInput.value, { expiresAt: incoming });
      closeModal();
      toast(
        type === 'entrada' ? 'Entrada registrada.' : type === 'saida' ? 'Saída registrada.' : 'Contagem registrada.',
        'success'
      );
    } catch (error) {
      errorEl.textContent = friendlyError(error);
    }
  });
}

// Grava a movimentação e o novo estoque juntos (o banco recusa um sem o outro)
export async function registerMovement(p, type, n, note, { expiresAt: incoming = '' } = {}) {
  const { F, db } = state.fb;
  await F.runTransaction(db, async (tx) => {
    const ref = F.doc(db, 'products', p.id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw Object.assign(new Error('gone'), { userMessage: 'Este produto foi excluído.' });
    const before = Number(snap.data().quantity) || 0;
    const { after, problem } = applyMovement(type, before, n);
    if (problem) throw Object.assign(new Error('movement'), { userMessage: problem });
    const movRef = F.doc(F.collection(db, 'movements'));
    tx.set(movRef, {
      productId: p.id,
      productName: snap.data().name,
      type,
      quantity: n,
      before,
      after,
      note: String(note || '')
        .trim()
        .slice(0, 200),
      by: state.user.uid,
      byName: myName(),
      at: F.serverTimestamp()
    });
    const update = {
      quantity: after,
      lastMovementId: movRef.id,
      updatedAt: F.serverTimestamp(),
      updatedBy: state.user.uid
    };
    // Entrada com validade: o produto fica com a data do que vence primeiro
    if (type === 'entrada' && incoming) {
      const final = mergedExpiry(snap.data().expiresAt || '', before, incoming);
      if (final !== (snap.data().expiresAt || '')) update.expiresAt = final;
    }
    tx.update(ref, update);
  });
}
