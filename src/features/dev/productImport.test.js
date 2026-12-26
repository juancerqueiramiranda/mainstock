import assert from 'node:assert/strict';
import { test } from 'node:test';
import { state } from '../../lib/state.js';
import { planImport } from './productImport.js';

test('lê a planilha e aponta o problema de cada linha', () => {
  state.products = [{ name: 'Papel A4' }];
  const { items } = planImport(
    'Produto;Quantidade;Unidade\nCaneta;12;cx\nCaneta;1;un\nPapel A4;3;resma\n;5;un\nCola;abc;un'
  );
  assert.deepEqual(
    items.map((item) => item.problem),
    ['', 'Repetido na planilha', 'Já existe no sistema', 'Sem nome', 'Quantidade inválida']
  );
  assert.equal(items[0].quantity, 12);
  assert.equal(items[0].unit, 'cx');
});

test('aceita vírgula como separador e campo entre aspas', () => {
  state.products = [];
  const { items } = planImport('Produto,Quantidade\n"Pasta, azul",4');
  assert.equal(items[0].name, 'Pasta, azul');
});

test('avisa quando falta a coluna Produto', () => {
  assert.match(planImport('Nome errado;Qtd\nx;1').error, /Produto/);
});
