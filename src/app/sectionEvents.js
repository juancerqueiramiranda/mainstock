import { $, $$ } from '../components/dom.js';
import { reducedMotion } from '../components/goo.js';
import { exportAudit, renderAudit } from '../features/audit/auditList.js';
import { bindDateFilter } from '../features/audit/dayFilter.js';
import { renderDashboard } from '../features/dashboard/dashboard.js';
import { openLoanForm } from '../features/loans/loanForm.js';
import { exportLoans, renderLoans } from '../features/loans/loanList.js';
import { exportMovements, renderMovements } from '../features/movements/movementList.js';
import { renderExpiryPanel } from '../features/products/expiryPanel.js';
import { openProductForm } from '../features/products/productForm.js';
import { exportProducts, renderProducts } from '../features/products/productList.js';
import { exportReport, loadReport } from '../features/reports/monthlyReport.js';
import { thisMonth } from '../features/reports/reportData.js';
import { addTaxonomy } from '../features/taxonomy/taxonomy.js';
import { openTicketForm } from '../features/tickets/ticketForm.js';
import { renderTickets } from '../features/tickets/ticketList.js';
import { isMobileDevice } from '../lib/device.js';
import { debounce } from '../lib/format.js';
import { state } from '../lib/state.js';
import { showSection } from './navigation.js';

export function bindSectionEvents() {
  $('#new-ticket').addEventListener('click', openTicketForm);
  for (const chip of $$('#ticket-chips .chip')) {
    chip.addEventListener('click', () => {
      state.ticketFilter = chip.dataset.ticket;
      renderTickets();
    });
  }
  $('#pending-notice').addEventListener('click', () => showSection('usuarios'));
  // Atalho: tecla / abre a busca de produtos
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || document.body.dataset.view !== 'app') return;
    if (event.target.closest('input, textarea, select, [contenteditable]') || $('#modal').open) return;
    event.preventDefault();
    showSection('produtos');
    $('#product-search').focus();
  });
  $('#new-product').addEventListener('click', () => openProductForm());
  $('#product-search').addEventListener('input', debounce(renderProducts, 120));
  $('#filter-category').addEventListener('change', renderProducts);
  $('#filter-group').addEventListener('change', renderProducts);
  for (const box of $$('#stats .kpi')) {
    box.addEventListener('click', () => {
      state.panelFilter = state.panelFilter === box.dataset.panel ? '' : box.dataset.panel; // clicar de novo volta ao normal
      renderDashboard();
      if (window.matchMedia('(max-width: 860px)').matches)
        $('#low-list')
          .closest('.panel')
          .scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
  }
  $('#expiry-more').addEventListener('click', () => {
    state.expiryShowAll = !state.expiryShowAll;
    renderExpiryPanel();
  });
  $('#low-more').addEventListener('click', () => {
    state.stockFilter = state.panelFilter === 'todos' ? '' : state.panelFilter || 'repor';
    renderProducts();
    showSection('produtos');
  });
  for (const chip of $$('#stock-chips .kpi')) {
    chip.addEventListener('click', () => {
      state.stockFilter = chip.dataset.stock;
      renderProducts();
    });
  }
  // Empréstimos
  $('#new-loan').addEventListener('click', () => openLoanForm());
  $('#loan-search').addEventListener('input', debounce(renderLoans, 120));
  for (const chip of $$('#loan-chips .chip')) {
    chip.addEventListener('click', () => {
      state.loanFilter = chip.dataset.loan;
      renderLoans();
    });
  }
  $('#export-loans').addEventListener('click', exportLoans);
  $('#loans-notice').addEventListener('click', () => {
    state.loanFilter = 'atrasado';
    renderLoans();
    showSection('emprestimos');
  });
  // Relatório do mês
  const moveMonth = (step) => {
    const m = state.report.month || thisMonth();
    state.report.month = new Date(m.getFullYear(), m.getMonth() + step, 1);
    loadReport();
  };
  $('#report-prev').addEventListener('click', () => moveMonth(-1));
  $('#report-next').addEventListener('click', () => moveMonth(1));
  $('#export-report').addEventListener('click', exportReport);
  // No celular a busca não mostra o atalho de teclado "( / )"
  if (isMobileDevice())
    for (const input of $$('[data-mobile-placeholder]')) input.placeholder = input.dataset.mobilePlaceholder;
  // Saiu do modo cartões (girou o celular, aumentou a janela): fecha a entrada/saída rápida
  window.matchMedia('(max-width: 720px)').addEventListener('change', () => {
    if (state.quick) {
      state.quick = null;
      renderProducts();
    }
  });
  $('#movement-search').addEventListener('input', debounce(renderMovements, 120));
  $('#filter-movement-type').addEventListener('change', renderMovements);
  $('#export-products').addEventListener('click', exportProducts);
  $('#export-movements').addEventListener('click', exportMovements);
  $('#export-audit').addEventListener('click', exportAudit);
  $('#audit-search').addEventListener('input', debounce(renderAudit, 120));
  bindDateFilter('movement', 'movements');
  bindDateFilter('audit', 'audit');
  bindDateFilter('ticket', 'tickets');
  $('#form-category').addEventListener('submit', (e) => addTaxonomy(e, 'categories', $('#category-name'), 'grupo'));
  $('#form-group').addEventListener('submit', (e) => addTaxonomy(e, 'groups', $('#group-name'), 'setor'));
}
