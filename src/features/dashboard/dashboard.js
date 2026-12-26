import { $, $$, clear, h } from '../../components/dom.js';
import { fmtDateTime, fmtNum } from '../../lib/format.js';
import { catName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { loanState } from '../loans/loanStatus.js';
import { moveBadge } from '../movements/movementList.js';
import { renderExpiryPanel } from '../products/expiryPanel.js';
import { matchesStock, ratio, stockStatus, tide } from '../products/stockStatus.js';

const PANEL_LIST_TITLES = {
  todos: 'Todos os produtos',
  cheio: 'Estoque em dia',
  baixo: 'Estoque baixo',
  falta: 'Sem estoque'
};

export function renderDashboard() {
  const low = state.products.filter((p) => stockStatus(p) !== 'ok');

  // Caixas do resumo: a quantidade de cada uma e qual está marcada
  for (const box of $$('#stats .kpi')) {
    const key = box.dataset.panel;
    const n = key === 'todos' ? state.products.length : state.products.filter((p) => matchesStock(p, key)).length;
    box.querySelector('.kpi-value').textContent = fmtNum(n);
    box.setAttribute('aria-pressed', String(key === state.panelFilter));
  }

  // Lista da esquerda: sem caixa marcada, mostra o que precisa de reposição;
  // com uma caixa marcada, mostra os produtos daquela caixa
  const key = state.panelFilter;
  const pool = key === 'todos' ? state.products : key ? state.products.filter((p) => matchesStock(p, key)) : low;
  const sorted = [...pool].sort((a, b) =>
    key === 'todos' || key === 'cheio' ? a.name.localeCompare(b.name, 'pt-BR') : ratio(a) - ratio(b)
  );
  $('#low-title').textContent = PANEL_LIST_TITLES[key] || 'Precisam de reposição';
  const emptyText = !state.products.length
    ? 'Nenhum produto cadastrado ainda.'
    : key === 'cheio'
      ? 'Nenhum produto com o estoque em dia.'
      : key === 'baixo'
        ? 'Nenhum produto com estoque baixo.'
        : key === 'falta'
          ? 'Nenhum produto sem estoque.'
          : 'Tudo acima do estoque mínimo.';
  clear(
    $('#low-list'),
    sorted.length
      ? sorted
          .slice(0, 8)
          .map((p) =>
            h(
              'li',
              {},
              h(
                'div',
                { class: 'list-main' },
                h('strong', {}, p.name),
                h(
                  'span',
                  { class: 'muted small' },
                  [catName(p.categoryId), p.location].filter(Boolean).join(' · ') || 'Sem grupo'
                )
              ),
              tide(p)
            )
          )
      : h('li', { class: 'empty' }, emptyText)
  );
  const more = $('#low-more');
  more.classList.toggle('hidden', sorted.length <= 8);
  more.textContent = `Ver os ${fmtNum(sorted.length)} em Produtos`;

  // Validade: em faixas, só o que ainda tem em estoque
  renderExpiryPanel();

  // Empréstimos atrasados
  const late = state.loans.filter((l) => loanState(l) === 'atrasado');
  const notice = $('#loans-notice');
  notice.classList.toggle('hidden', !late.length);
  if (late.length) {
    clear(
      notice,
      h(
        'span',
        {},
        h('strong', {}, late.length === 1 ? '1 empréstimo atrasado.' : `${late.length} empréstimos atrasados.`),
        ' Já passou da data de devolução.'
      ),
      h('span', { class: 'notice-go' }, 'Ver empréstimos')
    );
  }
  const badge = $('#loans-badge');
  badge.textContent = late.length;
  badge.classList.toggle('hidden', !late.length);

  const recent = state.movements.slice(0, 8);
  clear(
    $('#recent-list'),
    recent.length
      ? recent.map((m) =>
          h(
            'li',
            {},
            h(
              'div',
              { class: 'list-main' },
              h('strong', {}, m.productName),
              h('span', { class: 'muted small' }, `${m.byName} · ${fmtDateTime(m.at)}`)
            ),
            moveBadge(m)
          )
        )
      : h('li', { class: 'empty' }, 'As entradas e saídas aparecem aqui.')
  );
}
