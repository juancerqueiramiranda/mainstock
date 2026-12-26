import { normalize } from '../../lib/format.js';
import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { logAudit } from '../audit/auditEntry.js';
import { devState } from './devState.js';

export async function runImport(list, onProgress) {
  const { F, db } = state.fb;
  const groupIds = new Map(); // nome normalizado -> id (coleção categories = Grupos)
  const sectorIds = new Map(); // (coleção groups = Setores)
  for (const c of state.categories) groupIds.set(normalize(c.name), c.id);
  for (const c of state.groups) sectorIds.set(normalize(c.name), c.id);

  if (devState.importPlan.createTaxonomy) {
    const batch = F.writeBatch(db);
    let any = false;
    for (const [names, map, coll] of [
      [list.map((i) => i.group), groupIds, 'categories'],
      [list.map((i) => i.sector), sectorIds, 'groups']
    ]) {
      for (const name of new Set(names.filter(Boolean))) {
        if (map.has(normalize(name))) continue;
        const ref = F.doc(F.collection(db, coll));
        batch.set(ref, { name, updatedAt: F.serverTimestamp(), updatedBy: state.user.uid });
        map.set(normalize(name), ref.id);
        any = true;
      }
    }
    if (any) await batch.commit();
  }

  let done = 0;
  const queue = [...list];
  const worker = async () => {
    while (queue.length) {
      const item = queue.shift();
      const ref = F.doc(F.collection(db, 'products'));
      const batch = F.writeBatch(db);
      const data = {
        name: item.name,
        code: item.code,
        categoryId: groupIds.get(normalize(item.group)) || '',
        groupId: sectorIds.get(normalize(item.sector)) || '',
        unit: item.unit,
        quantity: item.quantity,
        minQuantity: item.min,
        location: item.location,
        notes: item.notes,
        createdAt: F.serverTimestamp(),
        createdBy: state.user.uid,
        updatedAt: F.serverTimestamp(),
        updatedBy: state.user.uid
      };
      if (item.quantity > 0) {
        const mov = F.doc(F.collection(db, 'movements'));
        data.lastMovementId = mov.id;
        batch.set(mov, {
          productId: ref.id,
          productName: item.name,
          type: 'inicial',
          quantity: item.quantity,
          before: 0,
          after: item.quantity,
          note: 'Importado de planilha',
          by: state.user.uid,
          byName: myName(),
          at: F.serverTimestamp()
        });
      }
      batch.set(ref, data);
      await batch.commit();
      done += 1;
      onProgress(done);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  logAudit('Produtos importados', `${done} produtos de planilha`);
  return done;
}
