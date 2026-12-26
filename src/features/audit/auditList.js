import { $, clear, h } from '../../components/dom.js';
import { fmtDay } from '../../lib/dates.js';
import { downloadCsv, fmtDateTime, fmtNum, normalize } from '../../lib/format.js';
import { state } from '../../lib/state.js';

function visibleAudit() {
  const term = normalize($('#audit-search').value);
  const source = state.day.audit ? state.day.audit.items : state.audit;
  return source.filter((a) => !term || normalize(`${a.actorName} ${a.action} ${a.detail}`).includes(term));
}

export function renderAudit() {
  if (state.level < 4) return;
  const list = visibleAudit();
  const day = state.day.audit;
  $('#audit-info').textContent = day
    ? day.loading
      ? 'Carregando…'
      : `${fmtNum(list.length)} ${list.length === 1 ? 'registro' : 'registros'} em ${fmtDay(day.date)}.`
    : '';
  if (!list.length) {
    const msg = day
      ? day.loading
        ? 'Carregando…'
        : 'Nenhum registro neste dia.'
      : state.audit.length
        ? 'Nada encontrado com essa busca.'
        : 'Nenhum registro ainda.';
    clear($('#audit-rows'), h('tr', {}, h('td', { colspan: 4, class: 'empty' }, msg)));
    return;
  }
  clear(
    $('#audit-rows'),
    list.map((a) =>
      h(
        'tr',
        {},
        h('td', { class: 'nowrap', 'data-label': 'Quando' }, fmtDateTime(a.at)),
        h('td', { 'data-label': 'Quem' }, a.actorName),
        h('td', { class: 'card-title' }, a.action),
        h('td', { class: 'muted', 'data-label': 'Detalhe' }, a.detail)
      )
    )
  );
}

export function exportAudit() {
  const rows = [['Data e hora', 'Quem', 'O que', 'Detalhe']];
  for (const a of visibleAudit()) rows.push([fmtDateTime(a.at), a.actorName, a.action, a.detail]);
  const suffix = state.day.audit ? state.day.audit.date : new Date().toISOString().slice(0, 10);
  downloadCsv(`historico-${suffix}.csv`, rows);
}
