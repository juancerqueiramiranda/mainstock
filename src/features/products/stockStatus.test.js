import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesStock, stockStatus } from './stockStatus.js';

test('zerado, abaixo do mínimo e em dia', () => {
  assert.equal(stockStatus({ quantity: 0, minQuantity: 5 }), 'out');
  assert.equal(stockStatus({ quantity: 2, minQuantity: 5 }), 'low');
  assert.equal(stockStatus({ quantity: 50, minQuantity: 5 }), 'ok');
});

test('o filtro "repor" junta o que falta e o que está baixo', () => {
  assert.equal(matchesStock({ quantity: 0, minQuantity: 5 }, 'repor'), true);
  assert.equal(matchesStock({ quantity: 2, minQuantity: 5 }, 'repor'), true);
  assert.equal(matchesStock({ quantity: 50, minQuantity: 5 }, 'repor'), false);
});
