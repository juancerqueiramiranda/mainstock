import { $, $$ } from '../components/dom.js';
import { showAuthPanel } from '../features/auth/authPanels.js';
import { state } from '../lib/state.js';
import { syncHighlights } from './highlights.js';
import { showSection } from './navigation.js';
import { setAccount, setMenu, watchKeyboard } from './shell.js';
import { isScreenHash, panelFromHash } from './views.js';

export function bindNavigation() {
  for (const btn of $$('.nav-item')) {
    btn.addEventListener('click', () => {
      showSection(btn.dataset.section);
      window.scrollTo({ top: 0 });
      $('#main').focus({ preventScroll: true });
    });
  }
  $('#menu-toggle').addEventListener('click', () => setMenu(!$('#sidebar').classList.contains('open')));
  $('#tab-menu').addEventListener('click', () => setMenu(!$('#sidebar').classList.contains('open')));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && $('#sidebar').classList.contains('open') && !$('#modal').open) setMenu(false);
  });
  window.matchMedia('(min-width: 861px)').addEventListener('change', (event) => {
    if (event.matches) setMenu(false);
  });
  window.addEventListener('resize', () => syncHighlights());
  // A fonte do menu pode terminar de carregar depois: ajusta a pílula ao tamanho final
  document.fonts?.ready.then(() => syncHighlights());
  // Bolinha no "Menu" da barra de baixo quando há pessoas aguardando ou erros novos
  const syncMenuBadge = () => {
    const any = ['#pending-badge', '#dev-badge', '#loans-badge', '#tickets-badge'].some((id) => {
      const el = $(id);
      return el && !el.classList.contains('hidden') && !el.closest('.nav-item')?.classList.contains('hidden');
    });
    $('#tab-menu-badge').classList.toggle('hidden', !any);
  };
  const badgeWatch = new MutationObserver(syncMenuBadge);
  for (const id of ['#pending-badge', '#dev-badge', '#loans-badge', '#tickets-badge'])
    badgeWatch.observe($(id), { attributes: true, attributeFilter: ['class'] });
  for (const id of ['#pending-badge', '#dev-badge', '#loans-badge', '#tickets-badge'])
    badgeWatch.observe($(id).closest('.nav-item'), { attributes: true, attributeFilter: ['class'] });
  watchKeyboard();
  $('#who-btn').addEventListener('click', () => setAccount(!$('#sidebar-foot').classList.contains('pop-open')));
  document.addEventListener('click', (e) => {
    if ($('#sidebar-foot').classList.contains('pop-open') && !e.target.closest('#sidebar-foot, #who-btn'))
      setAccount(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#sidebar-foot').classList.contains('pop-open')) {
      setAccount(false);
      $('#who-btn').focus();
    }
  });
}

export function bindAddressBar() {
  window.addEventListener('hashchange', () => {
    const target = location.hash.slice(1);
    if (document.body.dataset.view === 'auth' && panelFromHash(target)) {
      showAuthPanel(panelFromHash(target));
      return;
    }
    if (document.body.dataset.view === 'app' && target && target !== state.section && !isScreenHash(target))
      showSection(target);
  });
  // Abriu já num endereço: tela do sistema (ex.: #produtos) ou de entrada (ex.: #criar-conta)
  const initial = location.hash.slice(1);
  if (panelFromHash(initial)) state.authPanel = panelFromHash(initial);
  else if (initial && !isScreenHash(initial)) state.section = initial === 'auditoria' ? 'historico' : initial;
}
