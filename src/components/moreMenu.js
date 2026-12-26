import { $$ } from './dom.js';

export function initMoreMenus() {
  document.addEventListener('click', (event) => {
    for (const menu of $$('details.more[open]')) if (!menu.contains(event.target)) menu.open = false;
  });
  // Menu "Mais": abre por cima de tudo (não fica preso na rolagem da tabela) e sobe se não couber embaixo
  document.addEventListener(
    'toggle',
    (event) => {
      const details = event.target;
      if (!details.matches?.('details.more') || !details.open) return;
      for (const other of $$('details.more[open]')) if (other !== details) other.open = false;
      const menu = details.querySelector('.more-menu');
      const rect = details.querySelector('summary').getBoundingClientRect();
      details.dataset.top = rect.top;
      const height = menu.offsetHeight;
      const width = menu.offsetWidth;
      const fitsBelow = window.innerHeight - rect.bottom >= height + 8;
      menu.style.top = `${Math.max(8, fitsBelow ? rect.bottom + 4 : rect.top - height - 4)}px`;
      menu.style.left = `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`;
      menu.querySelector('button')?.focus();
    },
    true
  );
  const closeMenus = () => {
    for (const menu of $$('details.more[open]')) menu.open = false;
  };
  window.addEventListener('resize', closeMenus);
  document.addEventListener(
    'scroll',
    (event) => {
      if (event.target.closest?.('.more-menu')) return;
      for (const menu of $$('details.more[open]')) {
        const r = menu.querySelector('summary').getBoundingClientRect();
        if (Math.abs(r.top - Number(menu.dataset.top)) > 2) menu.open = false; // só fecha se o botão saiu do lugar
      }
    },
    true
  );
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape')
      for (const menu of $$('details.more[open]')) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
  });
}
