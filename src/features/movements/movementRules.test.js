import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyMovement } from './movementRules.js';

test('entrada soma e saída desconta', () => {
  assert.deepEqual(applyMovement('entrada', 10, 5), { after: 15 });
  assert.deepEqual(applyMovement('saida', 10, 4), { after: 6 });
});

test('dá para zerar o estoque, mas não ficar negativo', () => {
  assert.deepEqual(applyMovement('saida', 3, 3), { after: 0 });
  assert.match(applyMovement('saida', 3, 4).problem, /só há 3/);
});

test('contagem troca a quantidade e recusa a que não muda nada', () => {
  assert.deepEqual(applyMovement('ajuste', 10, 0), { after: 0 });
  assert.match(applyMovement('ajuste', 10, 10).problem, /Nada a ajustar/);
});
