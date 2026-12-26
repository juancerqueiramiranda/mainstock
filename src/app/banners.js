import { $, clear, h } from '../components/dom.js';
import { setViewAs } from '../features/dev/devMode.js';
import { isHexColor, readableText } from '../lib/color.js';
import { ROLES } from '../lib/roles.js';
import { state } from '../lib/state.js';
import { showSection } from './navigation.js';

let reloadTimer = null;

export function scheduleReload() {
  clearInterval(reloadTimer);
  let left = 10;
  state.reloadCountdown = left;
  renderBanners();
  reloadTimer = setInterval(() => {
    left -= 1;
    state.reloadCountdown = left;
    renderBanners();
    if (left <= 0) {
      clearInterval(reloadTimer);
      location.reload();
    }
  }, 1000);
}

export function renderBanners() {
  const box = $('#banners');
  const items = [];
  const cfg = state.config || {};
  if (state.reloadCountdown !== undefined) {
    items.push(
      h(
        'div',
        { class: 'banner banner-update', role: 'status' },
        h(
          'span',
          {},
          `Uma versão nova do sistema foi publicada. Atualizando em ${Math.max(0, state.reloadCountdown)}s…`
        ),
        h('button', { type: 'button', class: 'banner-btn', onclick: () => location.reload() }, 'Atualizar agora')
      )
    );
  }
  if (cfg.maintenance && state.realLevel >= 5) {
    items.push(
      h(
        'div',
        { class: 'banner banner-warn' },
        h('span', {}, 'Modo manutenção ligado'),
        h(
          'button',
          {
            type: 'button',
            class: 'banner-btn',
            onclick: () => {
              showSection('dev');
              $('[data-devtab="avisos"]')?.click();
            }
          },
          'Gerenciar'
        )
      )
    );
  }
  if (cfg.notice) {
    const custom = isHexColor(cfg.noticeColor);
    items.push(
      h(
        'div',
        {
          class: `banner ${custom ? 'banner-custom' : cfg.noticeTone === 'warn' ? 'banner-warn' : 'banner-info'}`,
          role: 'status',
          style: custom ? { backgroundColor: cfg.noticeColor, color: readableText(cfg.noticeColor) } : undefined
        },
        h('span', {}, cfg.notice)
      )
    );
  }
  if (state.viewAs && state.realLevel >= 5) {
    const label = Object.values(ROLES).find((r) => r.level === state.viewAs)?.label || '';
    items.push(
      h(
        'div',
        { class: 'banner banner-viewas' },
        h('span', {}, `Vendo como ${label}`),
        h('button', { type: 'button', class: 'banner-btn', onclick: () => setViewAs(null) }, 'Voltar ao modo Dev')
      )
    );
  }
  clear(box, items);
  document.body.classList.toggle('has-banner', items.length > 0);
  document.body.style.setProperty('--banner-h', `${box.offsetHeight}px`);
}
