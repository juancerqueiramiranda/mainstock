import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeUsername, passwordProblem, usernameProblem } from './accounts.js';

test('completa e padroniza o usuário', () => {
  assert.equal(normalizeUsername('juan'), 'juan.stock');
  assert.equal(normalizeUsername(' Juan.STOCK '), 'juan.stock');
});

test('recusa usuário fora do formato nome.stock', () => {
  for (const name of ['', 'a.stock', 'josé.stock', 'juan.cmed']) assert.notEqual(usernameProblem(name), '', name);
  assert.equal(usernameProblem('juan.stock'), '');
});

test('senha precisa de 8 caracteres, com letra e número', () => {
  for (const password of ['abc123', 'somenteletras', '1234567890']) assert.notEqual(passwordProblem(password), '');
  assert.equal(passwordProblem('estoque2027'), '');
});
