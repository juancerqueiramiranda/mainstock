import { fmtDay } from '../../lib/dates.js';

// ---------- Validade ----------
export const EXPIRY_WARN_DAYS = 30; // avisa quando faltar isso ou menos para vencer

export function daysUntil(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - today) / 86400000);
}

export function expiryInfo(p) {
  if (!p.expiresAt) return null;
  const days = daysUntil(p.expiresAt);
  if (days < 0) return { tone: 'out', days, label: `Vencido em ${fmtDay(p.expiresAt)}` };
  if (days === 0) return { tone: 'out', days, label: 'Vence hoje' };
  if (days <= EXPIRY_WARN_DAYS)
    return { tone: 'low', days, label: days === 1 ? 'Vence amanhã' : `Vence em ${days} dias` };
  return { tone: 'ok', days, label: `Válido até ${fmtDay(p.expiresAt)}` };
}

// Faixas do painel de Validade (dias até vencer; só produtos com estoque)
export const EXPIRY_TABS = [
  { key: 'vencidos', label: 'Vencidos', test: (d) => d < 0 },
  { key: 'semana', label: 'Esta semana', test: (d) => d >= 0 && d <= 7 },
  { key: 'mes', label: 'Este mês', test: (d) => d > 7 && d <= 30 },
  { key: 'tres', label: '3 meses', test: (d) => d > 30 && d <= 90 }
];

// "daqui a 4 meses", "venceu há 3 dias"…
export function distanceLabel(days) {
  if (days === 0) return 'vence hoje';
  if (days === 1) return 'vence amanhã';
  const abs = Math.abs(days);
  let span;
  if (abs < 31) span = `${abs} ${abs === 1 ? 'dia' : 'dias'}`;
  else if (abs < 365) {
    const months = Math.round(abs / 30.4);
    span = `${months} ${months === 1 ? 'mês' : 'meses'}`;
  } else {
    const years = Math.floor(abs / 365);
    const rest = Math.round((abs - years * 365) / 30.4);
    span = `${years} ${years === 1 ? 'ano' : 'anos'}${rest ? ` e ${rest} ${rest === 1 ? 'mês' : 'meses'}` : ''}`;
  }
  return days < 0 ? `venceu há ${span}` : `daqui a ${span}`;
}

// Com uma data por produto, ela é sempre a do que vence primeiro no estoque.
// Se o estoque estava zerado, vale a data do que chegou.
export function mergedExpiry(current, stockBefore, incoming) {
  if (!incoming) return current || '';
  if (!current || stockBefore <= 0) return incoming;
  return incoming < current ? incoming : current;
}

// Explica qual data o produto vai mostrar depois de uma entrada com validade
export function mergeMessage(p, incoming) {
  if (!incoming) return '';
  const stock = Number(p.quantity) || 0;
  const final = mergedExpiry(p.expiresAt, stock, incoming);
  return !p.expiresAt
    ? `O produto passa a ter validade: ${fmtDay(final)}.`
    : stock <= 0
      ? `Como o estoque estava zerado, a validade passa a ser ${fmtDay(final)}.`
      : final === p.expiresAt && incoming !== p.expiresAt
        ? `O produto continua marcado com ${fmtDay(p.expiresAt)}, porque o que já estava no estoque vence primeiro.`
        : final !== p.expiresAt
          ? `O produto passa a ser marcado com ${fmtDay(final)}, que vence primeiro.`
          : '';
}
