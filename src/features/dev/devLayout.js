import { h } from '../../components/dom.js';
import { reportError } from '../../lib/errorLog.js';

export const devCard = (title, ...children) => h('article', { class: 'panel dev-card' }, h('h2', {}, title), children);
export const kv = (rows) =>
  h(
    'dl',
    { class: 'kv' },
    rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v ?? '—')))
  );

export async function withBusy(event, fn) {
  const btn = event?.currentTarget;
  if (btn) btn.disabled = true;
  try {
    await fn();
  } catch (error) {
    reportError(error, 'dev');
  } finally {
    if (btn) btn.disabled = false;
  }
}
