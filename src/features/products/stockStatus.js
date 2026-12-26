import { h } from '../../components/dom.js';
import { fmtNum } from '../../lib/format.js';
import { expiryInfo } from './expiry.js';

// Produto com estoque que já venceu ou vence logo
const needsExpiryCare = (p) => (Number(p.quantity) || 0) > 0 && ['out', 'low'].includes(expiryInfo(p)?.tone);

export const cardsMode = () => window.matchMedia('(max-width: 720px)').matches;

export function stockStatus(p) {
  const qty = Number(p.quantity) || 0;
  const min = Number(p.minQuantity) || 0;
  if (qty === 0) return 'out';
  if (min > 0 && qty <= min) return 'low';
  return 'ok';
}

export function ratio(p) {
  const min = Number(p.minQuantity) || 0;
  return min ? (Number(p.quantity) || 0) / min : Number(p.quantity) || 0;
}

// Régua de maré: barra de nível do estoque comparada ao mínimo
export function tide(p) {
  const qty = Number(p.quantity) || 0;
  const min = Number(p.minQuantity) || 0;
  const scale = Math.max(min * 3, qty, 1);
  const status = stockStatus(p);
  const label =
    status === 'out'
      ? 'Zerado'
      : status === 'low'
        ? `No mínimo (${fmtNum(min)})`
        : min
          ? `Mínimo ${fmtNum(min)}`
          : 'Sem mínimo definido';
  return h(
    'div',
    { class: `tide-gauge ${status}`, title: label },
    h('span', { class: 'tide-qty' }, fmtNum(qty), h('span', { class: 'tide-unit' }, ` ${p.unit || 'un'}`)),
    h(
      'span',
      { class: 'tide-track', 'aria-hidden': 'true' },
      h('span', { class: 'tide-fill', style: { width: `${Math.min(100, (qty / scale) * 100)}%` } }),
      min ? h('span', { class: 'tide-min', style: { left: `${Math.min(100, (min / scale) * 100)}%` } }) : null
    ),
    h('span', { class: 'sr-only' }, label)
  );
}

export function matchesStock(p, filter) {
  if (!filter) return true;
  const status = stockStatus(p);
  if (filter === 'falta') return status === 'out';
  if (filter === 'baixo') return status === 'low';
  if (filter === 'cheio') return status === 'ok';
  if (filter === 'repor') return status !== 'ok';
  if (filter === 'validade') return needsExpiryCare(p);
  return true;
}
