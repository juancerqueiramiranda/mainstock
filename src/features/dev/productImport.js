import { normalize } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { UNITS } from '../products/units.js';

// --- leitura de CSV (aceita ; ou , e campos entre aspas) ---
function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const delim = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const HEADERS = {
  name: ['produto', 'nome', 'nome do produto', 'item', 'descricao'],
  code: ['codigo', 'cod', 'sku'],
  group: ['grupo', 'categoria', 'tipo'],
  sector: ['setor', 'area', 'departamento'],
  location: ['local', 'onde fica', 'localizacao'],
  quantity: ['quantidade', 'qtd', 'qtde', 'estoque', 'quantidade inicial'],
  unit: ['unidade', 'un', 'medida'],
  min: ['minimo', 'estoque minimo', 'qtd minima', 'quantidade minima'],
  notes: ['observacoes', 'observacao', 'obs', 'notas']
};

function toInt(value) {
  const t = String(value ?? '')
    .trim()
    .replace(/\./g, '')
    .replace(',', '.');
  if (!t) return 0;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && Number.isInteger(n) && n <= 1e9 ? n : null;
}

export function planImport(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: 'A planilha está vazia ou só tem o cabeçalho.' };
  const header = rows[0].map((c) => normalize(c));
  const col = {};
  for (const [key, names] of Object.entries(HEADERS)) {
    const idx = header.findIndex((h2) => names.includes(h2));
    if (idx >= 0) col[key] = idx;
  }
  if (col.name === undefined)
    return { error: 'Não encontrei a coluna "Produto". Confira o cabeçalho da planilha (primeira linha).' };
  const existing = new Set(state.products.map((p) => normalize(p.name)));
  const seen = new Set();
  const items = rows.slice(1).map((r, i) => {
    const get = (k) => (col[k] === undefined ? '' : String(r[col[k]] ?? '').trim());
    const item = {
      line: i + 2,
      name: get('name').slice(0, 120),
      code: get('code').slice(0, 40),
      group: get('group').slice(0, 60),
      sector: get('sector').slice(0, 60),
      location: get('location').slice(0, 80),
      quantity: toInt(get('quantity')),
      unit: UNITS.find((u) => u.toLowerCase() === get('unit').toLowerCase()) || 'un',
      min: toInt(get('min')),
      notes: get('notes').slice(0, 500),
      problem: ''
    };
    const key = normalize(item.name);
    if (!item.name) item.problem = 'Sem nome';
    else if (item.quantity === null) item.problem = 'Quantidade inválida';
    else if (item.min === null) item.problem = 'Mínimo inválido';
    else if (seen.has(key)) item.problem = 'Repetido na planilha';
    else if (existing.has(key)) item.problem = 'Já existe no sistema';
    seen.add(key);
    return item;
  });
  return { items, skipExisting: true, createTaxonomy: true };
}
