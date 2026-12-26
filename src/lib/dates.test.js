import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDayText } from './dates.js';

const cases = [
  ['31/03/2027', '2027-03-31', false],
  ['31032027', '2027-03-31', false],
  ['310327', '2027-03-31', false],
  ['02/2028', '2028-02-29', true],
  ['032027', '2027-03-31', true],
  ['0327', '2027-03-31', true]
];

for (const [text, iso, monthOnly] of cases) {
  test(`entende "${text}"`, () => assert.deepEqual(parseDayText(text), { iso, monthOnly }));
}

test('recusa datas que não existem', () => {
  for (const text of ['31/02/2027', '13/2027', 'abc', '1']) assert.equal(parseDayText(text), null, text);
});

test('vazio continua vazio', () => assert.equal(parseDayText('  '), ''));
