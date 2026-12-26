import { $, $$ } from '../components/dom.js';
import { renderDashboard } from '../features/dashboard/dashboard.js';
import { renderDev } from '../features/dev/devPanel.js';
import { renderLoans } from '../features/loans/loanList.js';
import { renderMovements } from '../features/movements/movementList.js';
import { renderFilters, renderProducts } from '../features/products/productList.js';
import { loadReport } from '../features/reports/monthlyReport.js';
import { renderTaxonomy } from '../features/taxonomy/taxonomy.js';
import { SECTION_NAMES } from '../features/tickets/ticketRules.js';
import { state } from '../lib/state.js';
import { canSee, setAccount, setMenu } from './shell.js';
import { setTitle } from './views.js';

// Ordem das telas no menu: decide de que lado a tela nova entra
const SECTION_ORDER = [
  'painel',
  'produtos',
  'movimentos',
  'emprestimos',
  'relatorio',
  'cadastros',
  'usuarios',
  'historico',
  'chamados',
  'perfil',
  'dev'
];

// A tela nova entra com um leve deslize: de lado no celular (como quem passa as abas),
// de cima ou de baixo no computador (acompanhando a pílula do menu).
function animateSectionIn(section, previous) {
  const el = $(`#sec-${section}`);
  if (!el) return;
  const dir = Math.sign(SECTION_ORDER.indexOf(section) - SECTION_ORDER.indexOf(previous)) || 1;
  const phone = window.matchMedia('(max-width: 860px)').matches;
  el.style.setProperty('--enter-x', phone ? `${dir * 16}px` : '0px');
  el.style.setProperty('--enter-y', phone ? '0px' : `${dir * 12}px`);
  el.classList.remove('section-enter');
  void el.offsetWidth; // reinicia a animação
  el.classList.add('section-enter');
  const done = (event) => {
    if (event.target !== el) return; // ignora animações de dentro da tela
    el.classList.remove('section-enter');
    el.removeEventListener('animationend', done);
  };
  el.addEventListener('animationend', done);
}

export function showSection(section) {
  setAccount(false);
  if (section === 'chamados' && state.section && state.section !== 'chamados') state.prevSection = state.section;
  if (!canSee(section)) section = 'painel';
  const previous = state.section;
  const changed = previous !== section && !$('#view-app').classList.contains('hidden');
  state.section = section;
  document.body.dataset.section = section;
  setTitle(SECTION_NAMES[section] || (section === 'chamados' ? 'Chamados' : ''));
  if (section === 'dev') renderDev();
  for (const sec of $$('.section')) sec.classList.toggle('hidden', sec.id !== `sec-${section}`);
  for (const btn of $$('.nav-item')) {
    const active = btn.dataset.section === section;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }
  setMenu(false);
  if (changed) animateSectionIn(section, previous);
  if (section === 'relatorio') loadReport();
  if (location.hash !== `#${section}`) history.replaceState(null, '', `#${section}`);
}

export function renderAll() {
  renderFilters();
  renderDashboard();
  renderProducts();
  renderMovements();
  renderTaxonomy();
  renderLoans();
  state.report.stale = true; // o relatório recarrega na próxima vez que abrir
}
