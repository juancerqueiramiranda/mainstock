import { $, $$, clear, h } from '../../components/dom.js';
import { fmtDay } from '../../lib/dates.js';
import { downloadCsv, fmtNum, normalize } from '../../lib/format.js';
import { catName, groupName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { openLoanForm } from '../loans/loanForm.js';
import { openMovement } from '../movements/movementForm.js';
import { expiryInfo } from './expiry.js';
import { openExpiryEdit } from './expiryPanel.js';
import { deleteProduct, openProductForm } from './productForm.js';
import { openQuick, quickPanel } from './quickMovement.js';
import { cardsMode, matchesStock, stockStatus, tide } from './stockStatus.js';

export function renderFilters() {
  const fill = (select, list, allLabel) => {
    const current = select.value;
    clear(
      select,
      h('option', { value: '' }, allLabel),
      list.map((c) => h('option', { value: c.id }, c.name))
    );
    select.value = list.some((c) => c.id === current) ? current : '';
  };
  fill($('#filter-category'), state.categories, 'Todos os grupos');
  fill($('#filter-group'), state.groups, 'Todos os setores');
}

function filteredProducts() {
  const term = normalize($('#product-search').value);
  const cat = $('#filter-category').value;
  const grp = $('#filter-group').value;
  return state.products.filter((p) => {
    if (cat && p.categoryId !== cat) return false;
    if (grp && p.groupId !== grp) return false;
    if (!matchesStock(p, state.stockFilter)) return false;
    if (!term) return true;
    return normalize(`${p.name} ${p.code} ${p.location} ${catName(p.categoryId)} ${groupName(p.groupId)}`).includes(
      term
    );
  });
}

// Atalhos de estoque embaixo da busca, com quantos produtos há em cada um
function renderStockChips() {
  for (const chip of $$('#stock-chips .kpi')) {
    const key = chip.dataset.stock;
    chip.setAttribute('aria-pressed', String(key === state.stockFilter));
    chip.querySelector('.kpi-value').textContent = fmtNum(state.products.filter((p) => matchesStock(p, key)).length);
    if (key === 'validade')
      chip.classList.toggle('hidden', !state.products.some((p) => p.expiresAt) && state.stockFilter !== 'validade');
  }
}

export function renderProducts() {
  renderStockChips();
  const list = filteredProducts();
  $('#product-count').textContent =
    list.length === state.products.length
      ? `${fmtNum(list.length)} ${list.length === 1 ? 'produto' : 'produtos'}`
      : `${fmtNum(list.length)} de ${fmtNum(state.products.length)} produtos`;

  if (!list.length) {
    const msg = state.products.length
      ? 'Nenhum produto com esses filtros.'
      : state.level >= 2
        ? 'Nenhum produto ainda. Clique em "Novo produto" para cadastrar o primeiro.'
        : 'Nenhum produto cadastrado ainda.';
    clear($('#product-rows'), h('tr', {}, h('td', { colspan: 6, class: 'empty' }, msg)));
    return;
  }

  clear(
    $('#product-rows'),
    list.map((p) => {
      const actions = [];
      if (state.level >= 2) {
        const go = (type) => (cardsMode() ? openQuick(p, type) : openMovement(p, type));
        actions.push(
          h('button', { type: 'button', class: 'btn btn-sm btn-in', onclick: () => go('entrada') }, 'Entrada'),
          h(
            'button',
            { type: 'button', class: 'btn btn-sm btn-out', onclick: () => go('saida'), disabled: !p.quantity },
            'Saída'
          )
        );
        if (state.level >= 3) {
          const menu = h(
            'details',
            { class: 'more' },
            h('summary', { class: 'btn btn-sm btn-ghost', 'aria-label': `Mais ações para ${p.name}` }, 'Mais'),
            h(
              'div',
              { class: 'more-menu', role: 'menu' },
              h(
                'button',
                {
                  type: 'button',
                  role: 'menuitem',
                  onclick: () => {
                    menu.open = false;
                    openProductForm(p);
                  }
                },
                'Editar'
              ),
              h(
                'button',
                {
                  type: 'button',
                  role: 'menuitem',
                  onclick: () => {
                    menu.open = false;
                    openMovement(p, 'ajuste');
                  }
                },
                'Contagem de estoque'
              ),
              h(
                'button',
                {
                  type: 'button',
                  role: 'menuitem',
                  onclick: () => {
                    menu.open = false;
                    openExpiryEdit(p);
                  }
                },
                p.expiresAt ? 'Mudar validade' : 'Informar validade'
              ),
              h(
                'button',
                {
                  type: 'button',
                  role: 'menuitem',
                  disabled: !p.quantity,
                  onclick: () => {
                    menu.open = false;
                    openLoanForm(p);
                  }
                },
                'Emprestar'
              ),
              h(
                'button',
                {
                  type: 'button',
                  role: 'menuitem',
                  class: 'danger',
                  onclick: () => {
                    menu.open = false;
                    deleteProduct(p);
                  }
                },
                'Excluir'
              )
            )
          );
          actions.push(menu);
        } else {
          actions.push(
            h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => openProductForm(p) }, 'Editar')
          );
        }
      }
      const meta = [catName(p.categoryId), groupName(p.groupId), p.location].filter(Boolean).join(' · ');
      const exp = expiryInfo(p);
      const quickOpen = state.quick?.id === p.id && cardsMode() && state.level >= 2;
      return h(
        'tr',
        { class: `row-${stockStatus(p)}${quickOpen ? ' has-quick' : ''}` },
        h(
          'td',
          {},
          h('strong', { class: 'cell-title' }, p.name),
          p.code ? h('span', { class: 'cell-sub' }, p.code) : null,
          meta ? h('span', { class: 'cell-sub show-sm' }, meta) : null,
          exp
            ? h('span', { class: `exp-badge ${exp.tone}${(Number(p.quantity) || 0) === 0 ? ' faded' : ''}` }, exp.label)
            : null
        ),
        h('td', { class: 'hide-sm' }, catName(p.categoryId) || h('span', { class: 'muted' }, '—')),
        h('td', { class: 'hide-sm' }, groupName(p.groupId) || h('span', { class: 'muted' }, '—')),
        h('td', { class: 'hide-sm' }, p.location || h('span', { class: 'muted' }, '—')),
        h('td', { class: 'col-qty' }, tide(p)),
        h('td', { class: 'col-actions' }, h('div', { class: 'row-actions' }, actions)),
        quickOpen ? quickPanel(p) : null
      );
    })
  );
}

export function exportProducts() {
  const rows = [
    [
      'Produto',
      'Código',
      'Grupo',
      'Setor',
      'Local',
      'Quantidade',
      'Unidade',
      'Mínimo',
      'Situação',
      'Fabricado em',
      'Válido até',
      'Observações'
    ]
  ];
  for (const p of filteredProducts()) {
    const status = stockStatus(p);
    rows.push([
      p.name,
      p.code,
      catName(p.categoryId),
      groupName(p.groupId),
      p.location,
      p.quantity,
      p.unit || 'un',
      p.minQuantity,
      status === 'out' ? 'Zerado' : status === 'low' ? 'No mínimo' : 'Ok',
      p.madeAt ? fmtDay(p.madeAt) : '',
      p.expiresAt ? fmtDay(p.expiresAt) : '',
      p.notes
    ]);
  }
  downloadCsv(`inventario-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}
