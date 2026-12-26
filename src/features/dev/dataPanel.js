import { clear, h } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { downloadCsv } from '../../lib/format.js';
import { downloadBackup } from './backup.js';
import { devCard } from './devLayout.js';
import { devState } from './devState.js';
import { importPreview } from './importPreview.js';
import { planImport } from './productImport.js';
import { resetCard } from './systemReset.js';

function downloadTemplate() {
  downloadCsv('modelo-importacao-produtos.csv', [
    ['Produto', 'Código', 'Grupo', 'Setor', 'Local', 'Quantidade', 'Unidade', 'Mínimo', 'Observações'],
    ['Papel A4 75g', 'PAP-001', 'Papelaria', 'Administrativo', 'Almoxarifado, prateleira 1', '40', 'resma', '10', ''],
    ['Detergente neutro 500ml', '', 'Limpeza', 'Manutenção', 'Depósito', '12', 'un', '4', 'Marca indiferente']
  ]);
}

export function dataPanel() {
  const fileInput = h('input', { type: 'file', accept: '.csv,text/csv', class: 'sr-only', id: 'import-file' });
  const fileLabel = h(
    'label',
    { for: 'import-file', class: 'file-drop' },
    h('strong', {}, 'Escolher planilha (.csv)'),
    h('span', { class: 'muted small' }, 'Excel: Salvar como → CSV')
  );
  const previewBox = h('div', { class: 'import-preview' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('Arquivo grande demais (máximo 5 MB).', 'error');
      return;
    }
    const text = await file.text();
    devState.importPlan = planImport(text);
    clear(previewBox, importPreview());
    fileInput.value = '';
  });
  if (devState.importPlan) previewBox.append(importPreview());

  return h(
    'div',
    { class: 'dev-grid' },
    devCard(
      'Backup completo',
      h('button', { type: 'button', class: 'btn btn-primary', onclick: downloadBackup }, 'Baixar backup')
    ),
    h(
      'article',
      { class: 'panel dev-card dev-wide' },
      h('h2', {}, 'Importar produtos de planilha'),
      h(
        'div',
        { class: 'row-gap' },
        fileLabel,
        fileInput,
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: downloadTemplate }, 'Baixar modelo')
      ),
      previewBox
    ),
    resetCard()
  );
}
