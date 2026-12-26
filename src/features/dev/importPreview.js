import { h } from '../../components/dom.js';
import { confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { fmtNum, normalize } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { renderDev } from './devPanel.js';
import { devState } from './devState.js';
import { runImport } from './importRunner.js';

export function importPreview() {
  if (!devState.importPlan) return h('div');
  if (devState.importPlan.error) return h('p', { class: 'form-error' }, devState.importPlan.error);
  const valid = () =>
    devState.importPlan.items.filter(
      (i) => !i.problem || (i.problem === 'Já existe no sistema' && !devState.importPlan.skipExisting)
    );
  const bad = devState.importPlan.items.filter((i) => i.problem && i.problem !== 'Já existe no sistema').length;
  const dup = devState.importPlan.items.filter((i) => i.problem === 'Já existe no sistema').length;
  const newGroups = new Set(
    devState.importPlan.items
      .map((i) => i.group)
      .filter((g) => g && !state.categories.some((c) => normalize(c.name) === normalize(g)))
  );
  const newSectors = new Set(
    devState.importPlan.items
      .map((i) => i.sector)
      .filter((s) => s && !state.groups.some((c) => normalize(c.name) === normalize(s)))
  );

  const skipBox = h('input', { type: 'checkbox', checked: devState.importPlan.skipExisting });
  const taxBox = h('input', { type: 'checkbox', checked: devState.importPlan.createTaxonomy });
  const summary = h('p', { class: 'import-summary' });
  const go = h('button', { type: 'button', class: 'btn btn-primary' });
  const progress = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const update = () => {
    devState.importPlan.skipExisting = skipBox.checked;
    devState.importPlan.createTaxonomy = taxBox.checked;
    const n = valid().length;
    summary.textContent = `${fmtNum(devState.importPlan.items.length)} linhas · ${fmtNum(n)} para importar · ${fmtNum(bad)} com problema${dup ? ` · ${fmtNum(dup)} já existem` : ''}`;
    go.textContent = n ? `Importar ${fmtNum(n)} ${n === 1 ? 'produto' : 'produtos'}` : 'Nada para importar';
    go.disabled = !n;
  };
  skipBox.addEventListener('change', update);
  taxBox.addEventListener('change', update);
  update();

  go.addEventListener('click', async () => {
    const list = valid();
    const ok = await confirmDialog({
      title: 'Importar produtos',
      message: `Cadastrar ${fmtNum(list.length)} produtos? As quantidades entram como "Estoque inicial" no histórico.`,
      confirmLabel: 'Importar'
    });
    if (!ok) return;
    go.disabled = true;
    try {
      const done = await runImport(list, (i) => {
        progress.textContent = `Importando… ${fmtNum(i)} de ${fmtNum(list.length)}`;
      });
      progress.textContent = `Pronto: ${fmtNum(done)} produtos importados.`;
      toast(`${fmtNum(done)} produtos importados.`, 'success');
      devState.importPlan = null;
    } catch (error) {
      progress.textContent =
        'A importação parou no meio. Os produtos já importados ficaram salvos; confira e importe o restante.';
      reportError(error, 'dev');
    }
  });

  const sample = devState.importPlan.items.slice(0, 50);
  return h(
    'div',
    {},
    summary,
    newGroups.size || newSectors.size
      ? h(
          'p',
          { class: 'muted small' },
          `Novos: ${[newGroups.size ? `${newGroups.size} grupo(s) (${[...newGroups].slice(0, 5).join(', ')}${newGroups.size > 5 ? '…' : ''})` : '', newSectors.size ? `${newSectors.size} setor(es) (${[...newSectors].slice(0, 5).join(', ')}${newSectors.size > 5 ? '…' : ''})` : ''].filter(Boolean).join(' e ')}.`
        )
      : null,
    h('label', { class: 'check' }, skipBox, h('span', {}, 'Pular produtos que já existem (mesmo nome)')),
    h('label', { class: 'check' }, taxBox, h('span', {}, 'Criar grupos e setores que ainda não existem')),
    h(
      'div',
      { class: 'table-wrap import-table' },
      h(
        'table',
        { class: 'table' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            ['Linha', 'Produto', 'Grupo', 'Setor', 'Qtd.', 'Mín.', 'Situação'].map((t) => h('th', { scope: 'col' }, t))
          )
        ),
        h(
          'tbody',
          {},
          sample.map((i) =>
            h(
              'tr',
              { class: i.problem ? 'row-low' : '' },
              h('td', { class: 'muted' }, i.line),
              h('td', {}, i.name || '—'),
              h('td', {}, i.group || '—'),
              h('td', {}, i.sector || '—'),
              h('td', { class: 'num' }, i.quantity ?? '?'),
              h('td', { class: 'num' }, i.min ?? '?'),
              h(
                'td',
                {},
                i.problem ? h('span', { class: 'status off' }, i.problem) : h('span', { class: 'status on' }, 'Ok')
              )
            )
          )
        )
      )
    ),
    devState.importPlan.items.length > 50
      ? h(
          'p',
          { class: 'muted small' },
          `Mostrando as 50 primeiras de ${fmtNum(devState.importPlan.items.length)} linhas.`
        )
      : null,
    h(
      'div',
      { class: 'row-gap' },
      go,
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost',
          onclick: () => {
            devState.importPlan = null;
            renderDev();
          }
        },
        'Cancelar'
      )
    ),
    progress
  );
}
