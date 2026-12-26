import { $, clear, h } from '../../components/dom.js';
import { isoDay } from '../../lib/dates.js';
import { reportError } from '../../lib/errorLog.js';
import { downloadCsv, fmtNum, toDate } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { monthLabel, reportData, sumBy, thisMonth } from './reportData.js';

export async function loadReport() {
  if (!state.report.month) state.report.month = thisMonth();
  const start = state.report.month;
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  const key = isoDay(start);
  if (state.report.key === key && state.report.items && !state.report.stale) {
    renderReport();
    return;
  }
  Object.assign(state.report, { key, items: null, loading: true, failed: false, stale: false });
  renderReport();
  try {
    const { F, db } = state.fb;
    const snap = await F.getDocs(
      F.query(
        F.collection(db, 'movements'),
        F.where('at', '>=', start),
        F.where('at', '<', end),
        F.orderBy('at', 'desc'),
        F.limit(5000)
      )
    );
    if (state.report.key !== key) return;
    Object.assign(state.report, { items: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false });
  } catch (error) {
    if (state.report.key !== key) return;
    Object.assign(state.report, { loading: false, failed: true });
    reportError(error, 'relatório do mês');
  }
  renderReport();
}

function barList(items, { unit = true, empty }) {
  if (!items.length) return h('p', { class: 'muted small' }, empty);
  const max = Math.max(...items.map((i) => i.value), 1);
  return h(
    'ul',
    { class: 'bar-list' },
    items.map((i) =>
      h(
        'li',
        {},
        h(
          'div',
          { class: 'bar-label' },
          h('span', { class: 'bar-name' }, i.label),
          h('strong', { class: 'bar-value' }, `${fmtNum(i.value)}${unit && i.unit ? ` ${i.unit}` : ''}`)
        ),
        h(
          'span',
          { class: `bar-track ${i.tone || ''}`, 'aria-hidden': 'true' },
          h('span', { class: 'bar-fill', style: { width: `${Math.max(3, (i.value / max) * 100)}%` } })
        )
      )
    )
  );
}

function renderReport() {
  const body = $('#report-body');
  if (!body) return;
  const month = state.report.month || thisMonth();
  $('#report-month').textContent = monthLabel(month);
  $('#report-next').disabled = month >= thisMonth();
  if (state.report.loading) {
    clear(body, h('p', { class: 'muted' }, 'Carregando o mês…'));
    return;
  }
  if (state.report.failed) {
    clear(
      body,
      h(
        'div',
        { class: 'panel' },
        h('p', {}, 'Não deu para carregar o relatório agora.'),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-ghost',
            onclick: () => {
              state.report.stale = true;
              loadReport();
            }
          },
          'Tentar de novo'
        )
      )
    );
    return;
  }
  const items = state.report.items || [];
  if (!items.length) {
    clear(
      body,
      h(
        'div',
        { class: 'panel' },
        h('p', { class: 'muted' }, `Nenhuma movimentação em ${monthLabel(month).toLowerCase()}.`)
      )
    );
    return;
  }

  const rows = reportData();
  const totalOut = rows.reduce((s, r) => s + r.saidas, 0);
  const totalIn = rows.reduce((s, r) => s + r.entradas, 0);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const loansInMonth = state.loans.filter((l) => {
    const d = toDate(l.at);
    return d && d >= month && d < end;
  }).length;
  const stat = (label, value) =>
    h(
      'div',
      { class: 'stat stat-static' },
      h('span', { class: 'stat-value' }, fmtNum(value)),
      h('span', { class: 'stat-label' }, label)
    );

  const topOut = rows
    .filter((r) => r.saidas)
    .sort((a, b) => b.saidas - a.saidas)
    .slice(0, 10)
    .map((r) => ({ label: r.name, value: r.saidas, unit: r.unit, tone: 'out' }));
  const topIn = rows
    .filter((r) => r.entradas)
    .sort((a, b) => b.entradas - a.entradas)
    .slice(0, 6)
    .map((r) => ({ label: r.name, value: r.entradas, unit: r.unit, tone: 'in' }));
  const diffs = rows.filter((r) => r.diff).sort((a, b) => a.diff - b.diff);

  clear(
    body,
    h(
      'div',
      { class: 'stats' },
      stat('itens saíram', totalOut),
      stat('itens entraram', totalIn),
      stat(items.length === 1 ? 'movimentação' : 'movimentações', items.length),
      stat(loansInMonth === 1 ? 'empréstimo' : 'empréstimos', loansInMonth)
    ),
    h(
      'div',
      { class: 'split' },
      h(
        'article',
        { class: 'panel' },
        h('h2', {}, 'Mais usados (saídas)'),
        barList(topOut, { empty: 'Nada saiu neste mês.' })
      ),
      h(
        'article',
        { class: 'panel' },
        h('h2', {}, 'Mais repostos (entradas)'),
        barList(topIn, { empty: 'Nada entrou neste mês.' })
      ),
      h(
        'article',
        { class: 'panel' },
        h('h2', {}, 'Saídas por setor'),
        barList(
          sumBy(rows, (r) => r.group),
          { unit: false, empty: 'Nada saiu neste mês.' }
        ),
        h('p', { class: 'muted small report-note' }, 'Soma das quantidades que saíram de cada setor.')
      ),
      h(
        'article',
        { class: 'panel' },
        h('h2', {}, 'Saídas por grupo'),
        barList(
          sumBy(rows, (r) => r.category || 'Sem grupo'),
          { unit: false, empty: 'Nada saiu neste mês.' }
        )
      )
    ),
    diffs.length
      ? h(
          'article',
          { class: 'panel report-diffs' },
          h('h2', {}, 'Diferenças encontradas na contagem'),
          h('p', { class: 'muted small' }, 'Quando a contagem da prateleira não bateu com o sistema.'),
          h(
            'ul',
            { class: 'list' },
            diffs.map((r) =>
              h(
                'li',
                {},
                h(
                  'div',
                  { class: 'list-main' },
                  h('strong', {}, r.name),
                  h('span', { class: 'muted small' }, r.diff < 0 ? 'Faltou na prateleira' : 'Sobrou na prateleira')
                ),
                h(
                  'span',
                  { class: `move-badge ${r.diff < 0 ? 'saida' : 'entrada'}` },
                  `${r.diff > 0 ? '+' : '−'}${fmtNum(Math.abs(r.diff))} ${r.unit}`
                )
              )
            )
          )
        )
      : null
  );
}

export function exportReport() {
  if (!state.report.items) return;
  const rows = [
    [
      'Produto',
      'Grupo',
      'Setor',
      'Unidade',
      'Entradas',
      'Saídas',
      'Diferença na contagem',
      'Movimentações',
      'Estoque atual'
    ]
  ];
  for (const r of reportData().sort((a, b) => b.saidas - a.saidas)) {
    rows.push([
      r.name,
      r.category,
      r.group,
      r.unit,
      r.entradas,
      r.saidas,
      r.diff,
      r.count,
      r.deleted ? 'Excluído' : r.stock
    ]);
  }
  downloadCsv(`relatorio-${state.report.key.slice(0, 7)}.csv`, rows);
}
