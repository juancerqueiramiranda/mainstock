import assert from 'node:assert/strict';
import { test } from 'node:test';
import { state } from '../../lib/state.js';
import { reportData, sumBy } from './reportData.js';

test('soma entradas, saídas e diferença de contagem por produto', () => {
  state.products = [{ id: 'a', quantity: 8, unit: 'cx' }];
  state.report.items = [
    { productId: 'a', productName: 'Papel', type: 'inicial', quantity: 10 },
    { productId: 'a', productName: 'Papel', type: 'saida', quantity: 3 },
    { productId: 'a', productName: 'Papel', type: 'ajuste', quantity: 8, before: 7, after: 8 },
    { productId: 'b', productName: 'Cola', type: 'saida', quantity: 2 }
  ];
  const [paper, glue] = reportData();
  assert.deepEqual([paper.entradas, paper.saidas, paper.diff, paper.count], [10, 3, 1, 3]);
  assert.equal(glue.deleted, true);
});

test('agrupa as saídas e põe a maior primeiro', () => {
  const rows = [
    { saidas: 2, group: 'TI' },
    { saidas: 5, group: '' },
    { saidas: 4, group: 'TI' },
    { saidas: 0, group: 'RH' }
  ];
  assert.deepEqual(
    sumBy(rows, (row) => row.group),
    [
      { label: 'TI', value: 6 },
      { label: 'Sem setor', value: 5 }
    ]
  );
});
