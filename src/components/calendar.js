import { append, clear, h } from './dom.js';

// ---------- Calendário próprio (substitui o seletor de data do navegador) ----------
const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

const WEEKDAYS = [
  ['D', 'Domingo'],
  ['S', 'Segunda'],
  ['T', 'Terça'],
  ['Q', 'Quarta'],
  ['Q', 'Quinta'],
  ['S', 'Sexta'],
  ['S', 'Sábado']
];
const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Abre um calendário preso a "anchor". value/min/max em AAAA-MM-DD. onPick(iso) ao escolher.
// years: true mostra também « » para pular um ano (útil para validade).
export function openCalendar(anchor, { value, min, max, years = false, onPick, onClear }) {
  closeCalendar();
  const maxDate = max ? fromIso(max) : null;
  const minDate = min ? fromIso(min) : null;
  const selected = value ? fromIso(value) : null;
  let view = new Date(
    (selected || maxDate || new Date()).getFullYear(),
    (selected || maxDate || new Date()).getMonth(),
    1
  );
  let focusDay = selected || maxDate || new Date();

  const pop = h('div', { class: 'cal', role: 'dialog', 'aria-label': 'Escolher data' });
  const title = h('p', { class: 'cal-title', 'aria-live': 'polite' });
  const prev = h('button', { type: 'button', class: 'cal-nav', 'aria-label': 'Mês anterior' }, '‹');
  const next = h('button', { type: 'button', class: 'cal-nav', 'aria-label': 'Próximo mês' }, '›');
  const prevYear = years
    ? h(
        'button',
        { type: 'button', class: 'cal-nav cal-year', 'aria-label': 'Ano anterior', title: 'Ano anterior' },
        '«'
      )
    : null;
  const nextYear = years
    ? h('button', { type: 'button', class: 'cal-nav cal-year', 'aria-label': 'Próximo ano', title: 'Próximo ano' }, '»')
    : null;
  const grid = h('div', { class: 'cal-grid', role: 'grid' });
  append(pop, [
    h(
      'div',
      { class: 'cal-head' },
      h('span', { class: 'cal-navs' }, prevYear, prev),
      title,
      h('span', { class: 'cal-navs' }, next, nextYear)
    ),
    h(
      'div',
      { class: 'cal-week', 'aria-hidden': 'true' },
      WEEKDAYS.map(([s, full]) => h('span', { title: full }, s))
    ),
    grid,
    onClear && value
      ? h(
          'button',
          {
            type: 'button',
            class: 'cal-clear',
            onclick: () => {
              closeCalendar();
              onClear();
              anchor.focus();
            }
          },
          'Limpar data'
        )
      : null
  ]);

  const today = toIso(new Date());
  const disabled = (d) => (maxDate && d > maxDate) || (minDate && d < minDate);

  function render() {
    title.textContent = `${MONTHS[view.getMonth()]} de ${view.getFullYear()}`;
    const nextMonth = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    next.disabled = Boolean(maxDate && nextMonth > maxDate);
    prev.disabled = Boolean(minDate && new Date(view.getFullYear(), view.getMonth(), 0) < minDate);
    if (nextYear)
      nextYear.disabled = Boolean(maxDate && new Date(view.getFullYear() + 1, view.getMonth(), 1) > maxDate);
    if (prevYear)
      prevYear.disabled = Boolean(minDate && new Date(view.getFullYear() - 1, view.getMonth() + 1, 0) < minDate);
    const cells = [];
    for (let i = 0; i < view.getDay(); i++) cells.push(h('span', { class: 'cal-empty' }));
    const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= days; day++) {
      const date = new Date(view.getFullYear(), view.getMonth(), day);
      const iso = toIso(date);
      const isFocus = toIso(focusDay) === iso;
      cells.push(
        h(
          'button',
          {
            type: 'button',
            class: [
              'cal-day',
              iso === today ? 'is-today' : '',
              selected && toIso(selected) === iso ? 'is-selected' : ''
            ]
              .join(' ')
              .trim(),
            disabled: disabled(date),
            tabindex: isFocus ? '0' : '-1',
            'aria-label': new Intl.DateTimeFormat('pt-BR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            }).format(date),
            'aria-pressed': selected && toIso(selected) === iso ? 'true' : 'false',
            dataset: { iso },
            onclick: () => pick(iso)
          },
          String(day)
        )
      );
    }
    clear(grid, cells);
  }

  function pick(iso) {
    closeCalendar();
    onPick(iso);
    anchor.focus();
  }

  function move(days) {
    const d = new Date(focusDay);
    d.setDate(d.getDate() + days);
    if (disabled(d)) return;
    focusDay = d;
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear())
      view = new Date(d.getFullYear(), d.getMonth(), 1);
    render();
    grid.querySelector(`[data-iso="${toIso(focusDay)}"]`)?.focus();
  }

  prev.addEventListener('click', () => {
    view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    render();
  });
  next.addEventListener('click', () => {
    view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    render();
  });
  prevYear?.addEventListener('click', () => {
    view = new Date(view.getFullYear() - 1, view.getMonth(), 1);
    render();
  });
  nextYear?.addEventListener('click', () => {
    view = new Date(view.getFullYear() + 1, view.getMonth(), 1);
    render();
  });
  pop.addEventListener('keydown', (e) => {
    const keys = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in keys && e.target.classList.contains('cal-day')) {
      e.preventDefault();
      move(keys[e.key]);
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCalendar();
      anchor.focus();
    }
  });

  render();
  anchor.setAttribute('aria-expanded', 'true');
  anchor.parentElement.append(pop);
  openCalendar.current = { pop, anchor };
  (grid.querySelector('[tabindex="0"]') || grid.querySelector('.cal-day:not([disabled])'))?.focus();
  document.addEventListener('pointerdown', outside, true);
}

function outside(e) {
  const cur = openCalendar.current;
  if (cur && !cur.pop.contains(e.target) && !cur.anchor.contains(e.target)) closeCalendar();
}

export function closeCalendar() {
  const cur = openCalendar.current;
  if (!cur) return;
  cur.pop.remove();
  cur.anchor.setAttribute('aria-expanded', 'false');
  openCalendar.current = null;
  document.removeEventListener('pointerdown', outside, true);
}
