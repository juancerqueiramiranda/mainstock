import { catName, groupName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];
export const monthLabel = (d) => `${MONTH_NAMES[d.getMonth()]} de ${d.getFullYear()}`;
export const thisMonth = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

// Soma as movimentações do mês por produto
export function reportData() {
  const byProduct = new Map();
  for (const m of state.report.items || []) {
    const row = byProduct.get(m.productId) || {
      id: m.productId,
      name: m.productName,
      entradas: 0,
      saidas: 0,
      diff: 0,
      count: 0
    };
    row.name = row.name || m.productName;
    row.count += 1;
    if (m.type === 'saida') row.saidas += m.quantity;
    else if (m.type === 'entrada' || m.type === 'inicial') row.entradas += m.quantity;
    else if (m.type === 'ajuste') row.diff += m.after - m.before;
    byProduct.set(m.productId, row);
  }
  const rows = [...byProduct.values()].map((r) => {
    const p = state.products.find((x) => x.id === r.id);
    return {
      ...r,
      unit: p?.unit || 'un',
      category: p ? catName(p.categoryId) : '',
      group: p ? groupName(p.groupId) : '',
      stock: p ? p.quantity : null,
      deleted: !p
    };
  });
  return rows;
}

// Os 8 que mais tiveram saída, agrupados por setor ou grupo
export function sumBy(rows, keyFn) {
  const map = new Map();
  for (const r of rows) {
    if (!r.saidas) continue;
    const key = keyFn(r) || 'Sem setor';
    map.set(key, (map.get(key) || 0) + r.saidas);
  }
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);
}
