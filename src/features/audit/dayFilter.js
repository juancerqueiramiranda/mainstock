import { closeCalendar, openCalendar } from '../../components/calendar.js';
import { $ } from '../../components/dom.js';
import { fmtDay, isoDay } from '../../lib/dates.js';
import { reportError } from '../../lib/errorLog.js';
import { state } from '../../lib/state.js';
import { renderMovements } from '../movements/movementList.js';
import { renderTickets } from '../tickets/ticketList.js';
import { renderAudit } from './auditList.js';

// Atualiza a barra de data (botão do calendário e "Todas as datas")
function showDayOnBar(bar, iso) {
  bar.querySelector('input[type=hidden]').value = iso || '';
  const btn = bar.querySelector('.date-btn');
  btn.querySelector('.date-btn-label').textContent = iso ? fmtDay(iso) : 'Escolher data';
  btn.classList.toggle('has-value', Boolean(iso));
  bar.querySelector('[data-clear]').classList.toggle('hidden', !iso);
}

// Busca no servidor tudo o que aconteceu no dia escolhido (não só os 300 mais recentes) e acompanha ao vivo.
function setDay(key, iso) {
  // Chamados: todos já estão carregados, então o filtro do dia é feito aqui mesmo
  if (key === 'tickets') {
    state.ticketDay = iso || '';
    showDayOnBar($('[data-date-filter="ticket"]'), iso);
    renderTickets();
    return;
  }
  const collectionName = key === 'audit' ? 'audit' : 'movements';
  const render = key === 'audit' ? renderAudit : renderMovements;
  const bar = $(`[data-date-filter="${key === 'audit' ? 'audit' : 'movement'}"]`);
  if (state.dayUnsub[key]) state.dayUnsub[key]();
  state.dayUnsub[key] = null;
  showDayOnBar(bar, iso);
  if (!iso) {
    state.day[key] = null;
    render();
    return;
  }
  const [y, m, d] = iso.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 1);
  state.day[key] = { date: iso, items: [], loading: true };
  render();
  const { F, db } = state.fb;
  const q = F.query(
    F.collection(db, collectionName),
    F.where('at', '>=', start),
    F.where('at', '<', end),
    F.orderBy('at', 'desc'),
    F.limit(2000)
  );
  state.dayUnsub[key] = F.onSnapshot(
    q,
    (snap) => {
      if (!state.day[key] || state.day[key].date !== iso) return;
      state.day[key] = { date: iso, items: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })), loading: false };
      render();
    },
    reportError
  );
}

export function bindDateFilter(barKey, key) {
  const bar = $(`[data-date-filter="${barKey}"]`);
  const input = bar.querySelector('input[type=hidden]');
  const btn = bar.querySelector('.date-btn');
  btn.addEventListener('click', () => {
    if (btn.getAttribute('aria-expanded') === 'true') {
      closeCalendar();
      return;
    }
    openCalendar(btn, { value: input.value, max: isoDay(new Date()), onPick: (iso) => setDay(key, iso) });
  });
  bar.querySelector('[data-today]').addEventListener('click', () => setDay(key, isoDay(new Date())));
  bar.querySelector('[data-clear]').addEventListener('click', () => setDay(key, ''));
  for (const btn of bar.querySelectorAll('.day-step')) {
    btn.addEventListener('click', () => {
      const base = input.value ? new Date(`${input.value}T12:00:00`) : new Date();
      base.setDate(base.getDate() + Number(btn.dataset.step));
      if (base > new Date()) return;
      setDay(key, isoDay(base));
    });
  }
}
