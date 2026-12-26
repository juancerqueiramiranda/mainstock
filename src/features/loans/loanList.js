import { $, $$, clear, h } from '../../components/dom.js';
import { fmtDay, isoDay } from '../../lib/dates.js';
import { downloadCsv, fmtDate, fmtDateTime, fmtNum, normalize } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { daysUntil } from '../products/expiry.js';
import { returnLoan } from './loanForm.js';
import { loanState } from './loanStatus.js';

function visibleLoans() {
  const term = normalize($('#loan-search').value);
  return state.loans
    .filter((l) => {
      const st = loanState(l);
      if (state.loanFilter === 'aberto' && st === 'devolvido') return false;
      if (state.loanFilter === 'atrasado' && st !== 'atrasado') return false;
      if (state.loanFilter === 'devolvido' && st !== 'devolvido') return false;
      return !term || normalize(`${l.productName} ${l.borrower} ${l.note}`).includes(term);
    })
    .sort((a, b) => {
      const open = (l) => (l.status === 'devolvido' ? 1 : 0);
      return open(a) - open(b) || (open(a) ? 0 : String(a.dueDate).localeCompare(String(b.dueDate)));
    });
}

export function renderLoans() {
  const open = state.loans.filter((l) => l.status !== 'devolvido');
  const late = open.filter((l) => loanState(l) === 'atrasado');
  for (const chip of $$('#loan-chips .chip')) {
    chip.setAttribute('aria-pressed', String(chip.dataset.loan === state.loanFilter));
    const counter = chip.querySelector('.chip-count');
    if (counter) counter.textContent = chip.dataset.loan === 'aberto' ? open.length || '' : late.length || '';
  }
  $('#new-loan').disabled = Boolean(state.loansBlocked);
  if (state.loansBlocked) {
    clear(
      $('#loan-rows'),
      h(
        'tr',
        {},
        h(
          'td',
          { colspan: 6, class: 'empty' },
          state.realLevel >= 5
            ? 'Os empréstimos ainda não foram liberados no banco: publique o arquivo firestore.rules atualizado no Firebase (Firestore → Regras).'
            : 'Os empréstimos ainda estão sendo ativados. Tente de novo mais tarde.'
        )
      )
    );
    return;
  }
  const list = visibleLoans();
  if (!list.length) {
    const msg = !state.loans.length
      ? state.level >= 2
        ? 'Nenhum empréstimo ainda. Use "Novo empréstimo" ou o "Mais" de um produto.'
        : 'Nenhum empréstimo registrado.'
      : state.loanFilter === 'atrasado'
        ? 'Nenhum empréstimo atrasado.'
        : 'Nenhum empréstimo com esse filtro.';
    clear($('#loan-rows'), h('tr', {}, h('td', { colspan: 6, class: 'empty' }, msg)));
    return;
  }
  clear(
    $('#loan-rows'),
    list.map((l) => {
      const st = loanState(l);
      const days = daysUntil(l.dueDate);
      const tag =
        st === 'devolvido'
          ? h('span', { class: 'loan-tag done' }, `Devolvido em ${fmtDate(l.returnedAt)}`)
          : st === 'atrasado'
            ? h(
                'span',
                { class: 'loan-tag late' },
                Math.abs(days) === 1 ? 'Atrasado 1 dia' : `Atrasado ${Math.abs(days)} dias`
              )
            : st === 'hoje'
              ? h('span', { class: 'loan-tag today' }, 'Devolver hoje')
              : h('span', { class: 'loan-tag ok' }, days === 1 ? 'Devolver amanhã' : `Faltam ${days} dias`);
      const action =
        st !== 'devolvido' && state.level >= 2
          ? h(
              'button',
              { type: 'button', class: 'btn btn-sm btn-in', onclick: () => returnLoan(l) },
              'Marcar devolvido'
            )
          : null;
      return h(
        'tr',
        { class: st === 'atrasado' ? 'row-late' : st === 'devolvido' ? 'row-done' : '' },
        h(
          'td',
          { class: 'card-title' },
          h('span', { class: 'card-title-text' }, l.productName),
          h('span', { class: 'loan-qty' }, `${fmtNum(l.quantity)} ${l.unit || 'un'}`)
        ),
        h(
          'td',
          { 'data-label': 'Com quem' },
          h(
            'span',
            { class: 'stack-cell' },
            h('strong', {}, l.borrower),
            l.note ? h('span', { class: 'cell-sub' }, l.note) : null
          )
        ),
        h(
          'td',
          { 'data-label': 'Saiu em', class: 'nowrap' },
          h('span', { class: 'stack-cell' }, fmtDate(l.at), h('span', { class: 'cell-sub' }, `por ${l.byName}`))
        ),
        h('td', { 'data-label': 'Devolver até', class: 'nowrap' }, fmtDay(l.dueDate)),
        h('td', { 'data-label': 'Situação' }, tag),
        h('td', { class: 'col-actions' }, action)
      );
    })
  );
}

export function exportLoans() {
  const rows = [
    [
      'Item',
      'Quantidade',
      'Unidade',
      'Com quem',
      'Saiu em',
      'Registrado por',
      'Devolver até',
      'Situação',
      'Devolvido em',
      'Observação'
    ]
  ];
  const labels = { aberto: 'Em aberto', hoje: 'Devolver hoje', atrasado: 'Atrasado', devolvido: 'Devolvido' };
  for (const l of visibleLoans()) {
    rows.push([
      l.productName,
      l.quantity,
      l.unit || 'un',
      l.borrower,
      fmtDateTime(l.at),
      l.byName,
      fmtDay(l.dueDate),
      labels[loanState(l)],
      l.returnedAt ? fmtDateTime(l.returnedAt) : '',
      l.note
    ]);
  }
  downloadCsv(`emprestimos-${isoDay(new Date())}.csv`, rows);
}
