import { normalize } from '../lib/format.js';
import { h } from './dom.js';

// ---------- Listas de seleção com visual próprio ----------
// O <select> continua existindo (guarda o valor e avisa mudanças), mas a lista que abre
// é nossa em vez da do Windows. Vale para todas as caixas de seleção do sistema.
let openSelect = null;

export function initCustomSelects() {
  // Em celular/tablet a lista nativa (roda de opções) é mais confortável: mantém.
  if (!window.matchMedia('(pointer: fine)').matches) return;

  document.addEventListener(
    'mousedown',
    (event) => {
      const select = event.target.closest?.('select');
      if (!select || select.disabled || select.multiple || select.size > 1 || event.button !== 0) return;
      event.preventDefault();
      select.focus();
      if (openSelect?.select === select) closeSelectList();
      else openSelectList(select);
    },
    true
  );

  document.addEventListener(
    'keydown',
    (event) => {
      const select = event.target;
      if (select?.tagName !== 'SELECT' || select.disabled || openSelect) return;
      const opens =
        event.key === ' ' ||
        event.key === 'Enter' ||
        event.key === 'F4' ||
        (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp'));
      if (opens) {
        event.preventDefault();
        openSelectList(select);
      }
    },
    true
  );

  window.addEventListener('resize', closeSelectList);
  // Fecha ao rolar só se a caixa realmente saiu do lugar (evita fechar por uma rolagem que já tinha acontecido)
  document.addEventListener(
    'scroll',
    (event) => {
      if (!openSelect || openSelect.list.contains(event.target)) return;
      const r = openSelect.select.getBoundingClientRect();
      if (Math.abs(r.top - openSelect.top) > 2 || Math.abs(r.left - openSelect.left) > 2) closeSelectList();
    },
    true
  );
}

function openSelectList(select) {
  closeSelectList();
  const host = select.closest('dialog') || document.body; // dentro de janelas, a lista precisa ficar na janela
  const list = h('div', {
    class: 'select-list',
    role: 'listbox',
    tabindex: '-1',
    'aria-label': select.getAttribute('aria-label') || ''
  });
  const items = [];
  Array.from(select.options).forEach((opt, index) => {
    if (opt.hidden) return;
    const item = h(
      'div',
      {
        class: `select-option${opt.selected ? ' is-selected' : ''}${opt.disabled ? ' is-disabled' : ''}`,
        role: 'option',
        id: `sel-opt-${index}`,
        'aria-selected': String(opt.selected),
        'aria-disabled': String(opt.disabled),
        title: opt.title || null,
        dataset: { index }
      },
      h('span', { class: 'select-check', 'aria-hidden': 'true' }),
      h('span', { class: 'select-label' }, opt.textContent)
    );
    item.addEventListener('mousedown', (e) => e.preventDefault());
    item.addEventListener('click', () => {
      if (!opt.disabled) choose(index);
    });
    item.addEventListener('mousemove', () => setActive(items.indexOf(item)));
    items.push(item);
    list.append(item);
  });
  if (!items.length) return;

  let active = Math.max(
    0,
    items.findIndex((i) => i.classList.contains('is-selected'))
  );

  function setActive(i, scroll = false) {
    if (i < 0 || i >= items.length) return;
    items[active]?.classList.remove('is-active');
    active = i;
    items[active].classList.add('is-active');
    list.setAttribute('aria-activedescendant', items[active].id);
    if (scroll) {
      // rola só dentro da lista (scrollIntoView poderia rolar a página e fechar a lista)
      const it = items[active];
      if (it.offsetTop < list.scrollTop) list.scrollTop = it.offsetTop - 4;
      else if (it.offsetTop + it.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = it.offsetTop + it.offsetHeight - list.clientHeight + 4;
    }
  }

  function choose(index) {
    const changed = select.selectedIndex !== Number(index);
    select.selectedIndex = Number(index);
    closeSelectList();
    select.focus();
    if (changed) {
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function step(dir) {
    let i = active;
    do {
      i += dir;
    } while (items[i] && items[i].classList.contains('is-disabled'));
    if (items[i]) setActive(i, true);
  }

  let typed = '';
  let typedTimer = null;
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(items.length - 1, true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!items[active].classList.contains('is-disabled')) choose(items[active].dataset.index);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeSelectList();
      select.focus();
    } else if (e.key === 'Tab') {
      closeSelectList();
      select.focus();
    } else if (e.key.length === 1) {
      // digitar letras pula para a opção que começa com elas
      typed += normalize(e.key);
      clearTimeout(typedTimer);
      typedTimer = setTimeout(() => {
        typed = '';
      }, 700);
      const found = items.findIndex((it) => normalize(it.textContent).startsWith(typed));
      if (found >= 0) setActive(found, true);
    }
  });

  host.append(list);
  const rect = select.getBoundingClientRect();
  const width = Math.max(rect.width, 180);
  list.style.minWidth = `${width}px`;
  list.style.maxWidth = `${Math.max(width, 360)}px`;
  const height = Math.min(list.scrollHeight + 2, 320);
  const below = window.innerHeight - rect.bottom;
  const up = below < height + 12 && rect.top > below;
  list.style.maxHeight = `${Math.min(320, (up ? rect.top : below) - 16)}px`;
  list.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - list.offsetWidth - 8))}px`;
  list.style.top = up ? `${Math.max(8, rect.top - list.offsetHeight - 6)}px` : `${rect.bottom + 6}px`;
  list.classList.toggle('opens-up', up);
  select.setAttribute('aria-expanded', 'true');
  setActive(active, true);
  list.focus({ preventScroll: true });

  // Ligado na hora (e desligado ao fechar): nunca fica "sobrando" para fechar outra lista depois
  const outside = (e) => {
    if (!list.contains(e.target) && e.target !== select) closeSelectList();
  };
  document.addEventListener('mousedown', outside, true);
  openSelect = { select, list, outside, top: rect.top, left: rect.left };
}

export function closeSelectList() {
  if (!openSelect) return;
  openSelect.list.remove();
  openSelect.select.setAttribute('aria-expanded', 'false');
  document.removeEventListener('mousedown', openSelect.outside, true);
  openSelect = null;
}
