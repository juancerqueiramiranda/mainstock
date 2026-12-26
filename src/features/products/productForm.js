import { busy } from '../../components/busy.js';
import { dateInput } from '../../components/dateInput.js';
import { h } from '../../components/dom.js';
import { field, selectEl } from '../../components/field.js';
import { closeModal, confirmDialog, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { isoDay } from '../../lib/dates.js';
import { reportError } from '../../lib/errorLog.js';
import { normalize } from '../../lib/format.js';
import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { auditEntry } from '../audit/auditEntry.js';
import { friendlyError } from '../auth/authErrors.js';
import { EXPIRY_WARN_DAYS } from './expiry.js';
import { validityField } from './expiryField.js';
import { UNITS } from './units.js';

export function openProductForm(product = null) {
  if (state.level < 2) return;
  const editing = Boolean(product);
  const p = product || {};
  const inputs = {
    name: h('input', { type: 'text', required: true, maxlength: 120, value: p.name || '' }),
    code: h('input', { type: 'text', maxlength: 40, value: p.code || '', placeholder: 'Ex.: MED-001' }),
    category: selectEl(
      {},
      [{ value: '', label: 'Sem grupo' }, ...state.categories.map((c) => ({ value: c.id, label: c.name }))],
      p.categoryId
    ),
    group: selectEl(
      {},
      [{ value: '', label: 'Sem setor' }, ...state.groups.map((g) => ({ value: g.id, label: g.name }))],
      p.groupId
    ),
    unit: selectEl(
      {},
      UNITS.map((u) => ({ value: u, label: u })),
      p.unit || 'un'
    ),
    quantity: h('input', {
      type: 'number',
      min: 0,
      max: 1000000000,
      step: 1,
      value: editing ? p.quantity : 0,
      disabled: editing,
      inputmode: 'numeric'
    }),
    min: h('input', {
      type: 'number',
      min: 0,
      max: 1000000000,
      step: 1,
      value: p.minQuantity ?? 0,
      inputmode: 'numeric'
    }),
    location: h('input', {
      type: 'text',
      maxlength: 80,
      value: p.location || '',
      placeholder: 'Ex.: Almoxarifado, prateleira 2'
    }),
    notes: h('textarea', { maxlength: 500, rows: 2 }, p.notes || ''),
    made: dateInput(p.madeAt, { label: 'Escolher data', max: isoDay(new Date()) }),
    validity: validityField(p.expiresAt || '')
  };
  // Fabricação quase nunca é usada: fica escondida atrás de um link (aparece se o produto já tiver)
  const madeBox = h(
    'div',
    { class: `span-2${p.madeAt ? '' : ' hidden'}` },
    field('Fabricado em', inputs.made.wrap, 'Opcional')
  );
  const madeLink = h(
    'button',
    {
      type: 'button',
      class: `link small made-link span-2${p.madeAt ? ' hidden' : ''}`,
      onclick: () => {
        madeBox.classList.remove('hidden');
        madeLink.classList.add('hidden');
      }
    },
    '+ Data de fabricação'
  );
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const noTaxonomy = !state.categories.length && !state.groups.length;

  const form = h(
    'form',
    { class: 'grid-form', novalidate: true, onsubmit: (e) => saveProduct(e, product, inputs, errorEl) },
    h('div', { class: 'span-2' }, field('Nome do produto', inputs.name)),
    field('Código', inputs.code),
    field('Unidade', inputs.unit),
    field('Grupo', inputs.category, 'Tipo do item: Papelaria, Limpeza…'),
    field('Setor', inputs.group, 'A quem pertence: Financeiro, Produção…'),
    field(
      editing ? 'Quantidade atual' : 'Quantidade inicial',
      inputs.quantity,
      editing ? 'Para mudar, use Entrada, Saída ou Contagem.' : null
    ),
    field('Estoque mínimo', inputs.min, 'Abaixo disso o produto aparece em "Precisam de reposição".'),
    h('div', { class: 'span-2' }, field('Onde fica', inputs.location)),
    h(
      'div',
      { class: 'span-2' },
      field(
        'Validade',
        inputs.validity.wrap,
        `Opcional: em branco, o produto não vence. O aviso aparece ${EXPIRY_WARN_DAYS} dias antes.`
      )
    ),
    madeLink,
    madeBox,
    h('div', { class: 'span-2' }, field('Observações', inputs.notes)),
    noTaxonomy
      ? h(
          'p',
          { class: 'muted small span-2' },
          state.level >= 3
            ? 'Dica: crie grupos e setores em "Grupos e setores" para organizar melhor.'
            : 'Ainda não há grupos nem setores. Um gestor pode criá-los.'
        )
      : null,
    h('div', { class: 'span-2' }, errorEl),
    h(
      'div',
      { class: 'modal-actions span-2' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn-primary' }, editing ? 'Salvar alterações' : 'Cadastrar produto')
    )
  );

  openModal({ title: editing ? 'Editar produto' : 'Novo produto', body: form, wide: true });
}

export function intOrNull(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 1000000000 ? n : null;
}

async function saveProduct(event, product, inputs, errorEl) {
  event.preventDefault();
  errorEl.textContent = '';
  const name = inputs.name.value.trim();
  const minQuantity = intOrNull(inputs.min.value);
  const quantity = product ? product.quantity : intOrNull(inputs.quantity.value);
  if (!name) {
    errorEl.textContent = 'Dê um nome ao produto.';
    return;
  }
  if (quantity === null || minQuantity === null) {
    errorEl.textContent = 'Quantidades precisam ser números inteiros, de 0 para cima.';
    return;
  }
  const expiresAt = inputs.validity.read();
  if (expiresAt === null) {
    errorEl.textContent = 'Não entendi a validade. Digite assim: 31/03/2027 ou 03/2027 (ou deixe em branco).';
    return;
  }
  const madeAt = inputs.made.input.value;
  const withExpiry = Boolean(expiresAt || madeAt);
  if (madeAt && expiresAt && madeAt > expiresAt) {
    errorEl.textContent = 'A data de fabricação está depois da validade.';
    return;
  }

  const dup = state.products.find((p) => p.id !== product?.id && normalize(p.name) === normalize(name));
  if (dup && !product) {
    const go = await confirmDialog({
      title: 'Produto parecido',
      message: `Já existe "${dup.name}". Cadastrar mesmo assim?`,
      confirmLabel: 'Cadastrar'
    });
    if (!go) {
      openProductForm();
      return;
    }
  }

  const { F, db } = state.fb;
  const data = {
    name,
    code: inputs.code.value.trim(),
    categoryId: inputs.category.value,
    groupId: inputs.group.value,
    unit: inputs.unit.value,
    minQuantity,
    location: inputs.location.value.trim(),
    notes: inputs.notes.value.trim(),
    updatedAt: F.serverTimestamp(),
    updatedBy: state.user.uid
  };
  // Só manda os campos de validade quando são usados (ou para apagar uma validade que existia)
  if (withExpiry || product?.expiresAt || product?.madeAt) Object.assign(data, { madeAt, expiresAt });

  await busy(event.submitter, async () => {
    try {
      if (product) {
        await F.updateDoc(F.doc(db, 'products', product.id), data);
        toast('Produto salvo.', 'success');
      } else {
        const ref = F.doc(F.collection(db, 'products'));
        const batch = F.writeBatch(db);
        const full = { ...data, quantity, createdAt: F.serverTimestamp(), createdBy: state.user.uid };
        if (quantity > 0) {
          const movRef = F.doc(F.collection(db, 'movements'));
          full.lastMovementId = movRef.id;
          batch.set(movRef, {
            productId: ref.id,
            productName: name,
            type: 'inicial',
            quantity,
            before: 0,
            after: quantity,
            note: 'Cadastro do produto',
            by: state.user.uid,
            byName: myName(),
            at: F.serverTimestamp()
          });
        }
        batch.set(ref, full);
        await batch.commit();
        toast('Produto cadastrado.', 'success');
      }
      closeModal();
    } catch (error) {
      errorEl.textContent = friendlyError(error);
    }
  });
}

export async function deleteProduct(p) {
  if (state.level < 3) return;
  const ok = await confirmDialog({
    title: 'Excluir produto',
    message: `Excluir "${p.name}"? O histórico de movimentações continua guardado.`,
    confirmLabel: 'Excluir produto',
    danger: true
  });
  if (!ok) return;
  const { F, db } = state.fb;
  try {
    const batch = F.writeBatch(db);
    batch.delete(F.doc(db, 'products', p.id));
    batch.set(
      F.doc(F.collection(db, 'audit')),
      auditEntry('Produto excluído', `${p.name} (estoque: ${p.quantity} ${p.unit || 'un'})`)
    );
    await batch.commit();
    toast('Produto excluído.', 'success');
  } catch (error) {
    reportError(error);
  }
}
