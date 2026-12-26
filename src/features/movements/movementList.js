import { $, clear, h } from '../../components/dom.js';
import { dayKey, dayTitle, fmtDay, fmtTime } from '../../lib/dates.js';
import { downloadCsv, fmtDateTime, fmtNum, normalize } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { MOVE_LABEL } from './movementTypes.js';

export function moveBadge(m) {
  const sign = m.type === 'saida' ? '−' : m.type === 'ajuste' ? '=' : '+';
  return h('span', { class: `move-badge ${m.type}` }, `${sign}${fmtNum(m.quantity)}`);
}

function visibleMovements() {
  const term = normalize($('#movement-search').value);
  const type = $('#filter-movement-type').value;
  const source = state.day.movements ? state.day.movements.items : state.movements;
  return source.filter(
    (m) => (!type || m.type === type) && (!term || normalize(`${m.productName} ${m.byName} ${m.note}`).includes(term))
  );
}

export function renderMovements() {
  const list = visibleMovements();
  const day = state.day.movements;
  $('#movement-info').textContent = day
    ? day.loading
      ? 'Carregando…'
      : `${fmtNum(list.length)} ${list.length === 1 ? 'movimentação' : 'movimentações'} em ${fmtDay(day.date)}.`
    : '';
  if (!list.length) {
    const msg = day
      ? day.loading
        ? 'Carregando…'
        : 'Nenhuma movimentação neste dia.'
      : state.movements.length
        ? 'Nada encontrado com esses filtros.'
        : 'Nenhuma movimentação registrada ainda.';
    clear($('#movement-rows'), h('tr', {}, h('td', { colspan: 7, class: 'empty' }, msg)));
    return;
  }
  // Agrupa por dia: um título ("Hoje", "Ontem", "Sexta-feira, 4 de dezembro") antes de cada dia
  const rows = [];
  let lastDay = '';
  const perDay = new Map();
  for (const m of list) {
    const k = dayKey(m.at);
    perDay.set(k, (perDay.get(k) || 0) + 1);
  }
  for (const m of list) {
    const k = dayKey(m.at);
    if (k !== lastDay) {
      lastDay = k;
      const n = perDay.get(k);
      rows.push(
        h(
          'tr',
          { class: 'day-row' },
          h(
            'th',
            { colspan: 7, scope: 'colgroup' },
            h('span', { class: 'day-name' }, dayTitle(m.at)),
            h('span', { class: 'day-count' }, `${fmtNum(n)} ${n === 1 ? 'movimentação' : 'movimentações'}`)
          )
        )
      );
    }
    rows.push(movementRow(m));
  }
  clear($('#movement-rows'), rows);
}

function movementRow(m) {
  return h(
    'tr',
    {},
    h('td', { class: 'nowrap', 'data-label': 'Hora' }, fmtTime(m.at)),
    h(
      'td',
      { class: 'card-title' },
      h('span', { class: 'card-title-text' }, m.productName),
      h('span', { class: 'show-cards' }, moveBadge(m))
    ),
    h('td', { 'data-label': 'Tipo' }, h('span', { class: `type-tag ${m.type}` }, MOVE_LABEL[m.type] || m.type)),
    h('td', { class: 'num hide-cards', 'data-label': 'Qtd.' }, moveBadge(m)),
    h(
      'td',
      { class: 'num nowrap muted', 'data-label': 'Estoque' },
      h('span', {}, `${fmtNum(m.before)} → `, h('strong', {}, fmtNum(m.after)))
    ),
    h('td', { 'data-label': 'Quem' }, m.byName),
    h('td', { class: 'muted', 'data-label': 'Observação' }, m.note || '—')
  );
}

export function exportMovements() {
  const rows = [['Data e hora', 'Produto', 'Tipo', 'Quantidade', 'Antes', 'Depois', 'Responsável', 'Observação']];
  for (const m of visibleMovements()) {
    rows.push([
      fmtDateTime(m.at),
      m.productName,
      MOVE_LABEL[m.type] || m.type,
      m.quantity,
      m.before,
      m.after,
      m.byName,
      m.note
    ]);
  }
  const suffix = state.day.movements ? state.day.movements.date : new Date().toISOString().slice(0, 10);
  downloadCsv(`movimentacoes-${suffix}.csv`, rows);
}
