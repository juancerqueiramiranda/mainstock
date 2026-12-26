import { toDate } from './format.js';

const pad2 = (n) => String(n).padStart(2, '0');
const isoOf = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
export const lastDayOf = (y, m) => new Date(y, m, 0).getDate();
const fullYear = (y) => (y < 100 ? 2000 + y : y);

// Entende a data digitada do jeito que vem na embalagem.
// dd/mm/aaaa, dd/mm/aa, mm/aaaa, mm/aa (mês e ano = último dia do mês), ou só os números: 31032027, 032027, 0327.
// Devolve { iso, monthOnly }, '' (vazio) ou null (não deu para entender).
export function parseDayText(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  const full = (d, m, y) => {
    y = fullYear(y);
    if (m < 1 || m > 12 || y < 2000 || y > 2100 || d < 1 || d > lastDayOf(y, m)) return null;
    return { iso: isoOf(y, m, d), monthOnly: false };
  };
  const month = (m, y) => {
    y = fullYear(y);
    if (m < 1 || m > 12 || y < 2000 || y > 2100) return null;
    return { iso: isoOf(y, m, lastDayOf(y, m)), monthOnly: true };
  };
  let m = t.match(/^(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{2}|\d{4})$/);
  if (m) return full(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})\s*[/.\-\s]\s*(\d{2}|\d{4})$/);
  if (m) return month(+m[1], +m[2]);
  if (/^\d+$/.test(t)) {
    if (t.length === 8) return full(+t.slice(0, 2), +t.slice(2, 4), +t.slice(4));
    if (t.length === 4) return month(+t.slice(0, 2), +t.slice(2));
    if (t.length === 6) {
      // 032027 (mês e ano) ou 310327 (dia, mês e ano com 2 dígitos)
      const asMonth = /^(19|20)/.test(t.slice(2)) ? month(+t.slice(0, 2), +t.slice(2)) : null;
      return asMonth || full(+t.slice(0, 2), +t.slice(2, 4), +t.slice(4));
    }
  }
  return null;
}

// Hoje + n meses (se o dia não existir no mês, fica no último dia dele)
export function monthsFromToday(n) {
  const now = new Date();
  const total = now.getMonth() + n;
  const y = now.getFullYear() + Math.floor(total / 12);
  const month = (total % 12) + 1;
  return isoOf(y, month, Math.min(now.getDate(), lastDayOf(y, month)));
}

export const dayKey = (value) => {
  const d = toDate(value);
  return d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : '';
};

export function dayTitle(value) {
  const d = toDate(value);
  if (!d) return 'Sem data';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const that = new Date(d);
  that.setHours(0, 0, 0, 0);
  const diff = Math.round((today - that) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  const text = d.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {})
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const fmtTime = (value) => {
  const d = toDate(value);
  return d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
};

export function fmtDay(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
export function isoDay(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
