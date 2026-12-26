import { showSection } from '../../app/navigation.js';
import { busy } from '../../components/busy.js';
import { dateInput } from '../../components/dateInput.js';
import { h } from '../../components/dom.js';
import { field, selectEl } from '../../components/field.js';
import { haptic } from '../../components/haptic.js';
import { closeModal, confirmDialog, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { fmtDay, isoDay } from '../../lib/dates.js';
import { fmtNum } from '../../lib/format.js';
import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { friendlyError } from '../auth/authErrors.js';
import { intOrNull } from '../products/productForm.js';

export function openLoanForm(product = null) {
  if (state.level < 2) return;
  const available = state.products.filter((p) => (Number(p.quantity) || 0) > 0);
  if (!available.length) {
    toast('Nenhum produto com estoque para emprestar.', 'error');
    return;
  }
  const pick = selectEl(
    { required: true },
    [
      { value: '', label: 'Escolha o item' },
      ...available.map((p) => ({ value: p.id, label: `${p.name} (${fmtNum(p.quantity)} ${p.unit || 'un'})` }))
    ],
    product?.id || ''
  );
  const qty = h('input', { type: 'number', min: 1, step: 1, value: 1, required: true, inputmode: 'numeric' });
  const borrower = h('input', {
    type: 'text',
    maxlength: 80,
    required: true,
    placeholder: 'Ex.: Ana, do Financeiro',
    autocomplete: 'off'
  });
  const inAWeek = new Date();
  inAWeek.setDate(inAWeek.getDate() + 7);
  const due = dateInput(isoDay(inAWeek), { min: isoDay(new Date()) });
  const note = h('input', { type: 'text', maxlength: 200, placeholder: 'Ex.: com cabo HDMI e controle' });
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const syncMax = () => {
    const p = state.products.find((x) => x.id === pick.value);
    qty.max = p ? p.quantity : '';
  };
  pick.addEventListener('change', syncMax);
  syncMax();

  const form = h(
    'form',
    {
      class: 'stack-form',
      novalidate: true,
      onsubmit: (e) => saveLoan(e, { pick, qty, borrower, due, note }, errorEl)
    },
    field('Item', pick),
    h('div', { class: 'grid-2' }, field('Quantidade', qty), field('Devolver até', due.wrap)),
    field('Com quem vai ficar', borrower),
    field('Observação', note),
    h('p', { class: 'muted small' }, 'O item sai do estoque agora e volta quando você marcar "Devolvido".'),
    errorEl,
    h(
      'div',
      { class: 'modal-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Registrar empréstimo')
    )
  );
  openModal({ title: 'Novo empréstimo', body: form });
}

async function saveLoan(event, f, errorEl) {
  event.preventDefault();
  errorEl.textContent = '';
  const p = state.products.find((x) => x.id === f.pick.value);
  const n = intOrNull(f.qty.value);
  const borrower = f.borrower.value.trim();
  const dueDate = f.due.input.value;
  const fail = (msg) => {
    haptic('erro');
    errorEl.textContent = msg;
  };
  if (!p) return fail('Escolha o item.');
  if (!n) return fail('Digite uma quantidade válida.');
  if (!borrower) return fail('Diga com quem o item vai ficar.');
  if (!dueDate) return fail('Escolha a data de devolução.');
  haptic();
  const { F, db } = state.fb;
  await busy(event.submitter, async () => {
    try {
      await F.runTransaction(db, async (tx) => {
        const ref = F.doc(db, 'products', p.id);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw Object.assign(new Error('gone'), { userMessage: 'Este produto foi excluído.' });
        const before = Number(snap.data().quantity) || 0;
        const after = before - n;
        if (after < 0) throw Object.assign(new Error('neg'), { userMessage: `Só há ${before} em estoque.` });
        const movRef = F.doc(F.collection(db, 'movements'));
        const loanRef = F.doc(F.collection(db, 'loans'));
        tx.set(movRef, {
          productId: p.id,
          productName: snap.data().name,
          type: 'saida',
          quantity: n,
          before,
          after,
          note: `Empréstimo: ${borrower} (devolver até ${fmtDay(dueDate)})`.slice(0, 200),
          by: state.user.uid,
          byName: myName(),
          at: F.serverTimestamp()
        });
        tx.update(ref, {
          quantity: after,
          lastMovementId: movRef.id,
          updatedAt: F.serverTimestamp(),
          updatedBy: state.user.uid
        });
        tx.set(loanRef, {
          productId: p.id,
          productName: snap.data().name,
          unit: snap.data().unit || 'un',
          quantity: n,
          borrower,
          dueDate,
          note: f.note.value.trim().slice(0, 200),
          status: 'aberto',
          movementId: movRef.id,
          by: state.user.uid,
          byName: myName(),
          at: F.serverTimestamp()
        });
      });
      closeModal();
      toast('Empréstimo registrado.', 'success');
      if (state.section !== 'emprestimos') showSection('emprestimos');
    } catch (error) {
      haptic('erro');
      errorEl.textContent = friendlyError(error);
    }
  });
}

export async function returnLoan(l) {
  if (state.level < 2) return;
  const ok = await confirmDialog({
    title: 'Confirmar devolução',
    message: `${l.borrower} devolveu ${fmtNum(l.quantity)} ${l.unit || 'un'} de "${l.productName}"? O item volta para o estoque.`,
    confirmLabel: 'Sim, foi devolvido'
  });
  if (!ok) return;
  haptic();
  const { F, db } = state.fb;
  try {
    await F.runTransaction(db, async (tx) => {
      const loanRef = F.doc(db, 'loans', l.id);
      const loanSnap = await tx.get(loanRef);
      if (!loanSnap.exists() || loanSnap.data().status !== 'aberto')
        throw Object.assign(new Error('done'), { userMessage: 'Este empréstimo já foi marcado como devolvido.' });
      const ref = F.doc(db, 'products', l.productId);
      const snap = await tx.get(ref);
      const changes = {
        status: 'devolvido',
        returnedAt: F.serverTimestamp(),
        returnedBy: state.user.uid,
        returnedByName: myName()
      };
      if (snap.exists()) {
        const before = Number(snap.data().quantity) || 0;
        const movRef = F.doc(F.collection(db, 'movements'));
        tx.set(movRef, {
          productId: l.productId,
          productName: snap.data().name,
          type: 'entrada',
          quantity: l.quantity,
          before,
          after: before + l.quantity,
          note: `Devolução: ${l.borrower}`.slice(0, 200),
          by: state.user.uid,
          byName: myName(),
          at: F.serverTimestamp()
        });
        tx.update(ref, {
          quantity: before + l.quantity,
          lastMovementId: movRef.id,
          updatedAt: F.serverTimestamp(),
          updatedBy: state.user.uid
        });
        changes.returnMovementId = movRef.id;
      }
      tx.update(loanRef, changes);
    });
    toast('Devolução registrada. O item voltou para o estoque.', 'success');
  } catch (error) {
    haptic('erro');
    toast(friendlyError(error), 'error');
  }
}
