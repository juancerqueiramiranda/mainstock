import { $, $$, clear } from '../../components/dom.js';
import { state } from '../../lib/state.js';
import { dataPanel } from './dataPanel.js';
import { devState } from './devState.js';
import { diagnosticsPanel } from './diagnostics.js';
import { errorsPanel, markErrorsSeen, renderErrorBadge } from './errorRecords.js';
import { noticesPanel } from './notices.js';

export function initDev() {
  for (const btn of $$('[data-devtab]')) {
    btn.addEventListener('click', () => {
      devState.tab = btn.dataset.devtab;
      renderDev();
    });
  }
}

export function renderDev() {
  if (state.realLevel < 5) return;
  for (const btn of $$('[data-devtab]')) {
    const on = btn.dataset.devtab === devState.tab;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', String(on));
  }
  const panel = $('#dev-panel');
  if (devState.tab === 'diagnostico') clear(panel, diagnosticsPanel());
  if (devState.tab === 'erros') {
    markErrorsSeen();
    clear(panel, errorsPanel());
  }
  if (devState.tab === 'avisos') clear(panel, noticesPanel());
  if (devState.tab === 'dados') clear(panel, dataPanel());
  renderErrorBadge();
}

export function onDevErrors() {
  if (devState.tab === 'erros' && errorsPanel.repaint && document.body.dataset.section === 'dev') errorsPanel.repaint();
  renderErrorBadge();
}

export function onDevConfig() {
  if (devState.tab === 'avisos' && document.body.dataset.section === 'dev') renderDev();
}
