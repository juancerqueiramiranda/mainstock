import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, globSync, readFileSync } from 'node:fs';

const worker = readFileSync('sw.js', 'utf8');

test('todo arquivo do sistema entra no cache para abrir sem internet', () => {
  const files = globSync('src/**/*.js').map((file) => file.replaceAll('\\', '/'));
  const expected = files.filter((file) => !file.endsWith('.test.js') && !file.endsWith('desktopLogin.js'));
  for (const file of expected) assert.ok(worker.includes(`'./${file}'`), `${file} não está no sw.js`);
});

test('o cache não pede arquivo que não existe', () => {
  for (const [, file] of worker.matchAll(/'\.\/([^']+\.\w+)'/g)) assert.ok(existsSync(file), file);
});
