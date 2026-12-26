import { $, $$ } from '../components/dom.js';
import { syncThemeGoo } from './highlights.js';

export function bindPreferences() {
  // Tema: Auto (segue o aparelho), Claro ou Escuro — fica guardado neste aparelho
  const syncThemeButtons = () => {
    const current = window.inventarioTema?.get() || 'auto';
    for (const btn of $$('[data-theme-option]'))
      btn.setAttribute('aria-checked', String(btn.dataset.themeOption === current));
    syncThemeGoo();
  };
  const syncMotionButtons = () => {
    const current = window.inventarioAnimacao?.get() || 'auto';
    for (const btn of $$('[data-motion-option]'))
      btn.setAttribute('aria-checked', String(btn.dataset.motionOption === current));
    // No Auto, avisa quando o aparelho está desligando as animações
    const hint = $('#motion-hint');
    if (hint) hint.classList.toggle('hidden', !(current === 'auto' && window.inventarioAnimacao?.systemReduces()));
    syncThemeGoo();
  };
  syncMotionButtons();
  for (const btn of $$('[data-motion-option]')) {
    btn.addEventListener('click', () => {
      window.inventarioAnimacao?.set(btn.dataset.motionOption);
      syncMotionButtons();
    });
  }
  for (const btn of $$('[data-theme-option]')) {
    btn.addEventListener('click', () => {
      window.inventarioTema?.set(btn.dataset.themeOption);
      syncThemeButtons();
    });
  }
  syncThemeButtons();
}
