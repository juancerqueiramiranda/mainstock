import { $, $$, clear, h } from '../../components/dom.js';
import { fmtDay, isoDay } from '../../lib/dates.js';
import { fmtDateTime, fmtNum, toDate } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { TICKET_STATUS, TICKET_TYPES, isSupport, unreadFor } from './ticketRules.js';
import { openTicket } from './ticketThread.js';

export function renderTickets() {
  const list = $('#ticket-list');
  if (!list) return;
  const support = isSupport();
  $('#ticket-chips').classList.toggle('hidden', !support);
  $('#tickets-intro').textContent = support
    ? 'Chamados abertos pelas pessoas do sistema. Os mais recentes ficam em cima.'
    : 'Teve problema com a conta, encontrou algo que não funciona ou tem uma dúvida? Abra um chamado e acompanhe a resposta por aqui.';
  const unread = state.tickets.filter(unreadFor).length;
  $('#tickets-badge').textContent = unread;
  $('#tickets-badge').classList.toggle('hidden', !unread);
  const pending = state.tickets.filter((t) => t.status !== 'resolvido').length;
  for (const chip of $$('#ticket-chips .chip')) {
    chip.setAttribute('aria-pressed', String(chip.dataset.ticket === state.ticketFilter));
    const counter = chip.querySelector('.chip-count');
    if (counter) counter.textContent = pending || '';
  }
  if (state.ticketsBlocked) {
    clear(
      list,
      h(
        'li',
        { class: 'empty' },
        support
          ? 'Os chamados ainda não foram liberados no banco: publique o firestore.rules atualizado no Firebase (Firestore → Regras).'
          : 'Os chamados ainda estão sendo ativados. Tente de novo mais tarde.'
      )
    );
    $('#new-ticket').disabled = true;
    return;
  }
  $('#new-ticket').disabled = false;
  const day = state.ticketDay;
  const shown = state.tickets.filter(
    (t) =>
      (!support ||
        !state.ticketFilter ||
        (state.ticketFilter === 'pendentes' ? t.status !== 'resolvido' : t.status === state.ticketFilter)) &&
      (!day || (toDate(t.at) && isoDay(toDate(t.at)) === day))
  );
  // "aberto em" é a data em que o chamado foi criado; a situação (Abertos/Resolvidos) vem antes, separada
  const n = shown.length;
  const statusWord =
    support && state.ticketFilter === 'resolvido'
      ? n === 1
        ? ' resolvido'
        : ' resolvidos'
      : support && state.ticketFilter === 'pendentes'
        ? n === 1
          ? ' ainda não resolvido'
          : ' ainda não resolvidos'
        : '';
  $('#ticket-info').textContent = day
    ? `${fmtNum(n)} ${n === 1 ? 'chamado' : 'chamados'}${statusWord}${statusWord ? ',' : ''} ${n === 1 ? 'aberto' : 'abertos'} em ${fmtDay(day)}.`
    : '';
  if (!shown.length) {
    clear(
      list,
      h(
        'li',
        { class: 'empty' },
        day
          ? 'Nenhum chamado aberto neste dia.'
          : state.tickets.length
            ? 'Nenhum chamado com esse filtro.'
            : support
              ? 'Nenhum chamado ainda.'
              : 'Você ainda não abriu nenhum chamado.'
      )
    );
    return;
  }
  clear(
    list,
    shown.map((t) =>
      h(
        'li',
        {},
        h(
          'button',
          { type: 'button', class: `ticket-card${unreadFor(t) ? ' is-unread' : ''}`, onclick: () => openTicket(t.id) },
          h(
            'span',
            { class: 'ticket-top' },
            h('span', { class: `ticket-status st-${t.status}` }, TICKET_STATUS[t.status] || t.status),
            h('span', { class: 'ticket-type' }, TICKET_TYPES[t.type] || t.type),
            unreadFor(t) ? h('span', { class: 'ticket-new' }, support ? 'Novidade' : 'Nova resposta') : null
          ),
          h('strong', { class: 'ticket-subject' }, t.subject),
          h(
            'span',
            { class: 'ticket-meta' },
            support ? `${t.byName}${t.username ? ` (${t.username})` : ''} · ` : '',
            `Aberto em ${fmtDateTime(t.at)}`,
            t.updatedAt && toDate(t.updatedAt)?.getTime() !== toDate(t.at)?.getTime()
              ? ` · atualizado ${fmtDateTime(t.updatedAt)}`
              : ''
          )
        )
      )
    )
  );
}
