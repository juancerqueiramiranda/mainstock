import { fmtDay } from '../lib/dates.js';
import { closeCalendar, openCalendar } from './calendar.js';
import { h } from './dom.js';

// Campo de data com o calendário do sistema (guarda AAAA-MM-DD num campo escondido)
export function dateInput(value, { label = 'Escolher data', min, max } = {}) {
  const input = h('input', { type: 'hidden', value: value || '' });
  const text = h('span', { class: 'date-btn-label' });
  const btn = h(
    'button',
    { type: 'button', class: 'date-btn', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
    calendarIcon(),
    text
  );
  const sync = () => {
    text.textContent = input.value ? fmtDay(input.value) : label;
    btn.classList.toggle('has-value', Boolean(input.value));
  };
  const set = (iso) => {
    input.value = iso || '';
    sync();
    input.dispatchEvent(new Event('change'));
  };
  btn.addEventListener('click', (event) => {
    event.preventDefault();
    if (btn.getAttribute('aria-expanded') === 'true') {
      closeCalendar();
      return;
    }
    openCalendar(btn, { value: input.value, min, max, years: true, onPick: set, onClear: () => set('') });
  });
  sync();
  return { wrap: h('div', { class: 'date-field' }, btn, input), input, set };
}

export function calendarIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  const rect = document.createElementNS(ns, 'rect');
  for (const [k, v] of Object.entries({ x: 3, y: 4.5, width: 14, height: 12.5, rx: 2.5 })) rect.setAttribute(k, v);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M3 8.5h14M7 2.8v3.4M13 2.8v3.4');
  svg.append(rect, path);
  return svg;
}
