import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthsFromToday } from '../../lib/dates.js';
import { distanceLabel, expiryInfo, mergedExpiry } from './expiry.js';

const isoIn = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

test('a situação da validade muda conforme os dias que faltam', () => {
  assert.equal(expiryInfo({}), null);
  assert.equal(expiryInfo({ expiresAt: isoIn(-1) }).tone, 'out');
  assert.equal(expiryInfo({ expiresAt: isoIn(0) }).label, 'Vence hoje');
  assert.equal(expiryInfo({ expiresAt: isoIn(1) }).label, 'Vence amanhã');
  assert.equal(expiryInfo({ expiresAt: isoIn(30) }).tone, 'low');
  assert.equal(expiryInfo({ expiresAt: isoIn(31) }).tone, 'ok');
});

test('com dois lotes, vale a data que vence primeiro', () => {
  assert.equal(mergedExpiry('2027-05-01', 10, '2027-03-01'), '2027-03-01');
  assert.equal(mergedExpiry('2027-03-01', 10, '2027-05-01'), '2027-03-01');
});

test('sem estoque, a validade antiga deixa de valer', () => {
  assert.equal(mergedExpiry('2027-03-01', 0, '2027-05-01'), '2027-05-01');
  assert.equal(mergedExpiry('2027-03-01', 5, ''), '2027-03-01');
});

test('texto da distância', () => {
  assert.equal(distanceLabel(0), 'vence hoje');
  assert.equal(distanceLabel(-3), 'venceu há 3 dias');
  assert.equal(distanceLabel(365), 'daqui a 1 ano');
});

test('somar meses nunca cria um dia que não existe', () => {
  for (let n = 0; n <= 24; n += 1) {
    const iso = monthsFromToday(n);
    const [y, m, d] = iso.split('-').map(Number);
    assert.equal(new Date(y, m - 1, d).getMonth() + 1, m, iso);
  }
});
