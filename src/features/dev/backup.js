import { h } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { state } from '../../lib/state.js';
import { APP_VERSION } from '../../lib/version.js';
import { logAudit } from '../audit/auditEntry.js';
import { withBusy } from './devLayout.js';

// ---------- 6) Backup e importação ----------
function plain(value) {
  if (value && typeof value.toDate === 'function') return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  return value;
}

export async function downloadBackup(e) {
  await withBusy(e, () => makeBackup());
}

export async function makeBackup({ silent = false } = {}) {
  const { F, db } = state.fb;
  const names = [
    'products',
    'categories',
    'groups',
    'movements',
    'loans',
    'users',
    'resets',
    'audit',
    'errors',
    'config'
  ];
  const out = { sistema: 'Mainstock', versao: APP_VERSION, geradoEm: new Date().toISOString(), colecoes: {} };
  for (const name of names) {
    let snap;
    try {
      snap = await F.getDocs(F.collection(db, name));
    } catch (error) {
      // Coleção nova cujas regras ainda não foram publicadas: o backup segue sem ela
      if (error?.code === 'permission-denied' && name === 'resets') continue;
      throw error;
    }
    out.colecoes[name] = snap.docs.map((d) => ({ id: d.id, ...plain(d.data()) }));
  }
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: `backup-inventario-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const NAMES = {
    products: 'produtos',
    categories: 'grupos',
    groups: 'setores',
    movements: 'movimentações',
    loans: 'empréstimos',
    users: 'usuários',
    resets: 'perfis resetados',
    audit: 'registros de histórico',
    errors: 'erros',
    config: 'configuração'
  };
  const counts = Object.entries(out.colecoes)
    .map(([k, v]) => `${v.length} ${NAMES[k] || k}`)
    .join(', ');
  toast(`Backup baixado (${counts}).`, 'success');
  if (!silent) logAudit('Backup baixado', counts);
}
