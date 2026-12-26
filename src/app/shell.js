import { $, $$, clear, h } from '../components/dom.js';
import { renderEmailChange } from '../features/account/emailChange.js';
import { DEV_SECTOR, TI_SECTOR, isAdminEmail, isDevEmail } from '../features/auth/accounts.js';
import { isSupport } from '../features/tickets/ticketRules.js';
import { isMobileDevice } from '../lib/device.js';
import { myName } from '../lib/lookups.js';
import { ROLES, ROLE_CAN } from '../lib/roles.js';
import { state } from '../lib/state.js';
import { syncHighlights, syncThemeGoo } from './highlights.js';

export function canSee(section) {
  const btn = $(`.nav-item[data-section="${section}"]`);
  return btn && state.level >= Number(btn.dataset.min);
}

export function renderShell() {
  for (const el of $$('[data-min]')) el.classList.toggle('hidden', state.level < Number(el.dataset.min));
  // Itens do menu podem ter aparecido ou sumido (mudou o nível): a pílula acompanha
  requestAnimationFrame(() => syncHighlights());
  $('#who-name').textContent = myName();
  $('#who-user').textContent = state.profile?.username || '';
  $('#profile-user').value = state.profile?.username || '';
  const profileSector = $('#profile-sector');
  const hasDevOption = Array.from(profileSector.options).some((o) => o.value === DEV_SECTOR);
  const showDevOption = state.realLevel >= 5 || state.profile?.sector === DEV_SECTOR;
  if (showDevOption && !hasDevOption) profileSector.append(h('option', { value: DEV_SECTOR }, DEV_SECTOR));
  if (!showDevOption && hasDevOption) profileSector.querySelector(`option[value="${DEV_SECTOR}"]`).remove();
  // TI só aparece para admin ou para quem já é da TI (aí fica travado: só o admin tira)
  const hasTiOption = Array.from(profileSector.options).some((o) => o.value === TI_SECTOR);
  const showTiOption = state.realLevel >= 4 || state.profile?.sector === TI_SECTOR;
  if (showTiOption && !hasTiOption) profileSector.append(h('option', { value: TI_SECTOR }, TI_SECTOR));
  if (!showTiOption && hasTiOption) profileSector.querySelector(`option[value="${TI_SECTOR}"]`).remove();
  profileSector.value = state.profile?.sector || '';
  profileSector.disabled =
    (state.profile?.sector === DEV_SECTOR && state.realLevel < 5) ||
    (state.profile?.sector === TI_SECTOR && state.realLevel < 4);
  const roleKey = isDevEmail(state.user?.email)
    ? 'dev'
    : isAdminEmail(state.user?.email)
      ? 'admin'
      : state.profile?.role;
  $('#who-role').textContent = ROLES[roleKey]?.label || '';
  $('#profile-role').textContent = ROLES[roleKey]?.label || '';
  const can = [...(ROLE_CAN[roleKey] || [])];
  // Da TI (e liberado): atende os chamados mesmo sem ser admin
  if (isSupport() && roleKey !== 'admin' && roleKey !== 'dev') can.push('Responder e resolver os chamados (setor TI)');
  clear(
    $('#profile-role-can'),
    can.map((item) => h('li', {}, item))
  );
  $('#profile-role-box').classList.toggle('hidden', !can.length);
  $('#profile-role-more').textContent =
    roleKey === 'admin' || roleKey === 'dev'
      ? ''
      : 'Precisa fazer algo que não está aqui? Peça a um administrador para mudar o seu nível.';
  // Desenvolvedor aparece em roxo, como tudo que é do Dev
  $('#who-role').classList.toggle('role-dev', roleKey === 'dev');
  $('#profile-role').classList.toggle('role-dev', roleKey === 'dev');
  $('#profile-name').value = state.profile?.name || '';
  $('#profile-email').value = state.user?.email || '';
  renderEmailChange();
  $('#pw-username').value = state.profile?.username || state.user?.email || '';
  const first = myName().split(' ')[0];
  $('#greeting').textContent = `Olá, ${first}`;
  $('#today').textContent = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date()
  );
  if (state.level < 4) $('#pending-notice').classList.add('hidden');
}

// Teclado do celular: enquanto ele está aberto, a barra de baixo some
// (senão ela sobe junto com o teclado e fica no meio da tela).
export function watchKeyboard() {
  const body = document.body;
  const typesText = (el) =>
    Boolean(
      el?.matches?.(
        'textarea, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="hidden"]):not([type="file"]):not([type="range"]):not([type="color"])'
      )
    ) &&
    !el.disabled &&
    !el.readOnly;

  // 1) Assim que o campo recebe o toque (antes do teclado terminar de subir)
  document.addEventListener('focusin', (event) => {
    if (typesText(event.target)) body.classList.add('typing');
  });
  // tocar de novo num campo que já estava selecionado (o teclado reabre, mas não há novo "focusin")
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (typesText(event.target)) body.classList.add('typing');
    },
    true
  );
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!typesText(document.activeElement)) body.classList.remove('typing');
    }, 60);
  });

  // 2) Pela altura da tela: percebe quando o teclado fecha com o campo ainda selecionado
  const vv = window.visualViewport;
  let baseW = window.innerWidth;
  let baseH = window.innerHeight;
  let wasOpen = false;
  const check = () => {
    if (window.innerWidth !== baseW) {
      baseW = window.innerWidth;
      baseH = window.innerHeight;
    } // girou o celular
    const visible = vv ? Math.min(vv.height, window.innerHeight) : window.innerHeight;
    if (!wasOpen) baseH = Math.max(baseH, window.innerHeight);
    const open = baseH - visible > 150;
    body.classList.toggle('keyboard-open', open);
    if (wasOpen && !open) body.classList.remove('typing'); // fechou o teclado (botão voltar, "ok", etc.)
    wasOpen = open;
  };
  (vv || window).addEventListener('resize', check);
  window.addEventListener('orientationchange', () => setTimeout(check, 300));

  // 3) "Buscar"/"Ir" no teclado fecha o teclado e mostra o resultado
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.matches?.('input[type="search"]') && isMobileDevice()) {
      event.preventDefault();
      event.target.blur();
    }
  });
}

// Menu do celular: abre por cima da tela inteira (a barra de atalhos fica embaixo)
export function setMenu(open) {
  $('#sidebar').classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#tab-menu').setAttribute('aria-expanded', String(open));
  $('#tab-menu span:not(.tab-dot)').textContent = open ? 'Fechar' : 'Menu';
  syncHighlights();
  syncThemeGoo();
}

// Opções (computador): nome, baixar o app e tema ficam num quadro que abre
// pelo botão "Opções", no pé do menu lateral
export function setAccount(open) {
  const foot = $('#sidebar-foot');
  const btn = $('#who-btn');
  if (!foot || !btn) return;
  foot.classList.toggle('pop-open', open);
  btn.setAttribute('aria-expanded', String(open));
  if (open) requestAnimationFrame(syncThemeGoo);
}
