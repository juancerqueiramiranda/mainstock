import { busy } from '../../components/busy.js';
import { $, h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { reducedMotion } from '../../components/goo.js';
import { haptic } from '../../components/haptic.js';
import { toast } from '../../components/toast.js';
import { fmtDay } from '../../lib/dates.js';
import { fmtNum } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { friendlyError } from '../auth/authErrors.js';
import { openMovement, registerMovement } from '../movements/movementForm.js';
import { mergeMessage } from './expiry.js';
import { validityField } from './expiryField.js';
import { intOrNull } from './productForm.js';
import { renderProducts } from './productList.js';

// ---------- Entrada/saída rápida (celular): − 1 + e confirmar, sem abrir janela ----------
export function openQuick(p, type) {
  state.quick = state.quick?.id === p.id && state.quick.type === type ? null : { id: p.id, type, qty: 1 };
  renderProducts();
  if (state.quick)
    requestAnimationFrame(() =>
      $('.quick-go')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
    );
}

export function quickPanel(p) {
  const q = state.quick;
  const isOut = q.type === 'saida';
  const max = isOut ? Number(p.quantity) || 0 : 1000000000;
  if (q.qty > max) q.qty = Math.max(1, max);
  const input = h('input', {
    type: 'number',
    min: 1,
    max,
    step: 1,
    inputmode: 'numeric',
    value: q.qty,
    class: 'quick-qty',
    'aria-label': 'Quantidade'
  });
  const go = h('button', { type: 'button', class: `btn quick-go ${isOut ? 'btn-out-solid' : 'btn-in-solid'}` });
  const sync = () => {
    const n = intOrNull(input.value) || 0;
    go.textContent = `${isOut ? 'Tirar' : 'Pôr'} ${fmtNum(n)} ${p.unit || 'un'}`;
    go.disabled = !n || n > max;
  };
  const set = (n) => {
    const v = Math.max(1, Math.min(max, n));
    input.value = v;
    q.qty = v;
    sync();
  };
  input.addEventListener('input', () => {
    q.qty = intOrNull(input.value) || 1;
    sync();
  });

  // Entrada rápida (celular): validade do que chegou, igual à janela de Entrada do computador.
  // O que foi digitado fica guardado em state.quick, porque a lista é redesenhada quando o estoque muda.
  const validity = isOut ? null : validityField(q.exp || '');
  const expNote = h('p', { class: 'muted small validity-merge', 'aria-live': 'polite' });
  const expBox = validity
    ? h(
        'div',
        { class: `quick-exp${p.expiresAt || q.showExp ? '' : ' hidden'}` },
        field(
          'Validade do que chegou',
          validity.wrap,
          p.expiresAt ? `Hoje: ${fmtDay(p.expiresAt)}. Em branco se for a mesma.` : 'Opcional.'
        ),
        expNote
      )
    : null;
  const expLink =
    validity && !p.expiresAt && !q.showExp
      ? h(
          'button',
          {
            type: 'button',
            class: 'link small made-link',
            onclick: () => {
              q.showExp = true;
              expBox.classList.remove('hidden');
              expLink.classList.add('hidden');
              validity.text.focus();
            }
          },
          '+ Informar validade'
        )
      : null;
  if (validity) {
    const keep = () => {
      q.exp = validity.peek() || '';
      expNote.textContent = mergeMessage(p, validity.peek());
    };
    validity.text.addEventListener('input', keep);
    validity.text.addEventListener('change', keep);
    keep();
  }

  go.addEventListener('click', () => {
    const n = intOrNull(input.value);
    if (!n) return;
    const incoming = validity && !expBox.classList.contains('hidden') ? validity.read() : '';
    if (incoming === null) {
      haptic('erro');
      toast('Confira a validade: digite assim 31/03/2027 (ou deixe em branco).', 'error');
      validity.text.focus();
      return;
    }
    haptic();
    busy(go, async () => {
      try {
        await registerMovement(p, q.type, n, '', { expiresAt: incoming });
        state.quick = null;
        toast(
          isOut
            ? `Saída de ${fmtNum(n)} ${p.unit || 'un'} registrada.`
            : `Entrada de ${fmtNum(n)} ${p.unit || 'un'} registrada.`,
          'success'
        );
        renderProducts();
      } catch (error) {
        haptic('erro');
        toast(friendlyError(error), 'error');
      }
    });
  });
  sync();
  return h(
    'td',
    { class: 'col-quick' },
    h(
      'div',
      { class: `quick quick-${q.type}` },
      h(
        'div',
        { class: 'quick-head' },
        h('span', { class: 'quick-title' }, isOut ? 'Saída rápida' : 'Entrada rápida'),
        h(
          'button',
          {
            type: 'button',
            class: 'link',
            onclick: () => {
              state.quick = null;
              renderProducts();
              openMovement(p, q.type);
            }
          },
          'Anotar detalhes'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'icon-btn quick-close',
            'aria-label': 'Fechar',
            onclick: () => {
              state.quick = null;
              renderProducts();
            }
          },
          '✕'
        )
      ),
      h(
        'div',
        { class: 'quick-row' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn quick-step',
            'aria-label': 'Menos um',
            onclick: () => {
              haptic();
              set((intOrNull(input.value) || 1) - 1);
            }
          },
          '−'
        ),
        input,
        h(
          'button',
          {
            type: 'button',
            class: 'btn quick-step',
            'aria-label': 'Mais um',
            onclick: () => {
              haptic();
              set((intOrNull(input.value) || 0) + 1);
            }
          },
          '+'
        ),
        go
      ),
      h(
        'div',
        { class: 'quick-presets' },
        [5, 10, 20].map((n) =>
          h('button', { type: 'button', class: 'chip', disabled: n > max, onclick: () => set(n) }, String(n))
        ),
        isOut && max > 1
          ? h('button', { type: 'button', class: 'chip', onclick: () => set(max) }, `Tudo (${fmtNum(max)})`)
          : null
      ),
      expLink,
      expBox
    )
  );
}
