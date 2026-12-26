import { $, $$, h } from '../components/dom.js';
import { glideGoo, glideGooY } from '../components/goo.js';
import { state } from '../lib/state.js';

// Barra de baixo (celular) e menu lateral (computador e programa) andam juntos
export function syncHighlights() {
  syncTabbar();
  syncNavPill();
  syncThemeGoo();
}

// Menu lateral: a gota desce ou sobe até a seção marcada, esticando no caminho
function syncNavPill() {
  const nav = $('#nav');
  const pill = $('#nav-pill');
  if (!nav || !pill) return;
  const target = $('#nav .nav-item.active:not(.hidden)');
  const phoneMenu = window.matchMedia('(max-width: 860px)').matches; // no celular o menu é uma grade
  if (phoneMenu || !target || !target.offsetHeight || !nav.offsetHeight) {
    // menu escondido: na próxima vez a gota só aparece no lugar
    pill.classList.remove('show');
    pill._at = null;
    return;
  }
  pill.classList.toggle('is-dev', target.classList.contains('nav-dev'));
  const items = $$('#nav .nav-item:not(.hidden)');
  const first = items[0];
  const last = items[items.length - 1];
  glideGooY(
    pill,
    { top: target.offsetTop, bot: target.offsetTop + target.offsetHeight },
    {
      min: first.offsetTop,
      max: last.offsetTop + last.offsetHeight
    }
  );
}

// Barra de baixo: só UMA aba marcada. Com o menu aberto, é o "Fechar";
// numa tela que não tem atalho (Empréstimos, Relatório...), é o "Menu".
function syncTabbar() {
  const bar = $('#tabbar');
  const pill = $('#tab-pill');
  if (!bar || !pill) return;
  const open = $('#sidebar').classList.contains('open');
  const target = open
    ? $('#tab-menu')
    : $(`#tabbar .tab-item[data-section="${state.section}"]:not(.hidden)`) || $('#tab-menu');
  for (const tab of $$('#tabbar .tab-item')) {
    const on = tab === target;
    if (on && !tab.classList.contains('on')) {
      // reinicia a animação do ícone
      tab.classList.remove('on');
      void tab.offsetWidth;
    }
    tab.classList.toggle('on', on);
  }
  const barBox = bar.getBoundingClientRect();
  const box = target.getBoundingClientRect();
  if (!barBox.width || !box.width) {
    pill._at = null;
    return;
  } // barra escondida (computador)
  const inset = 8;
  const tabs = $$('#tabbar .tab-item:not(.hidden)').map((t) => t.getBoundingClientRect().left - barBox.left + inset);
  glideGoo(pill, box.left - barBox.left + inset, box.width - inset * 2, {
    min: Math.min(...tabs),
    max: Math.max(...tabs)
  });
}

// Seletores de tema e de animações: a mesma gota
export function syncThemeGoo() {
  for (const box of $$('.theme-options')) syncOptionGoo(box);
}

function syncOptionGoo(box) {
  let wrap = box.querySelector('.goo');
  if (!wrap) {
    wrap = h('span', { class: 'goo goo-theme', 'aria-hidden': 'true' });
    box.prepend(wrap);
    box.classList.add('has-goo');
  }
  const target = box.querySelector('[aria-checked="true"]');
  if (!target || !box.offsetWidth || !target.offsetWidth) {
    wrap._at = null;
    wrap.classList.remove('show');
    return;
  }
  const opts = $$('[role="radio"]', box).map((b) => b.offsetLeft);
  glideGoo(wrap, target.offsetLeft, target.offsetWidth, { min: Math.min(...opts), max: Math.max(...opts) });
}
