import { h } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { typedConfirm } from '../../components/typedConfirm.js';
import { myName } from '../../lib/lookups.js';
import { ROLES } from '../../lib/roles.js';
import { state } from '../../lib/state.js';
import { auditEntry } from '../audit/auditEntry.js';

const personLabel = (u) => (u.username ? `${u.name} (${u.username})` : u.name);

export function confirmResetUser(u) {
  typedConfirm({
    title: 'Resetar perfil',
    intro: h('span', {}, 'O perfil de ', h('strong', {}, personLabel(u)), ' vai ser apagado e refeito do zero.'),
    items: [
      'O login continua valendo. Na próxima vez que entrar, a pessoa encontra nome, usuário e setor já preenchidos e só confirma.',
      `O nível volta para Pendente${u.role !== 'pendente' && ROLES[u.role] ? ` (hoje é ${ROLES[u.role].label})` : ''}: depois do novo cadastro, alguém precisa liberar o acesso de novo.`,
      'Movimentações, empréstimos e histórico feitos por ela continuam como estão.'
    ],
    word: 'RESETAR',
    confirmLabel: 'Resetar perfil',
    run: () => resetUser(u)
  });
}

export function confirmDeleteUser(u, alreadyReset = false) {
  typedConfirm({
    title: 'Excluir conta',
    intro: h('span', {}, 'A conta de ', h('strong', {}, personLabel(u)), ' vai ser excluída de vez.'),
    items: [
      `O perfil é apagado${u.username ? ` e o usuário ${u.username} fica livre para outra pessoa usar` : ''}.`,
      'Diferente do reset, nada fica guardado: se tentar entrar de novo, a pessoa cai num cadastro em branco, como alguém novo, e precisa ser liberada outra vez.',
      'Movimentações, empréstimos e histórico feitos por ela continuam como estão.',
      'Não dá para desfazer.'
    ],
    word: 'EXCLUIR',
    confirmLabel: 'Excluir conta',
    run: () => deleteUser(u, alreadyReset)
  });
}

async function resetUser(u) {
  const { F, db } = state.fb;
  const batch = F.writeBatch(db);
  // Os dados ficam guardados para preencher o cadastro; o nome nome.stock continua reservado para a pessoa
  batch.set(F.doc(db, 'resets', u.id), {
    name: String(u.name || '').slice(0, 80),
    username: String(u.username || '').slice(0, 30),
    sector: String(u.sector || '').slice(0, 40),
    email: u.email,
    previousRole: String(u.role || '').slice(0, 20),
    by: state.user.uid,
    byName: myName().slice(0, 80),
    at: F.serverTimestamp()
  });
  batch.delete(F.doc(db, 'users', u.id));
  batch.set(F.doc(F.collection(db, 'audit')), auditEntry('Perfil resetado', personLabel(u)));
  await batch.commit();
  toast(`Perfil de ${u.name} resetado.`, 'success');
}

async function deleteUser(u, alreadyReset) {
  const { F, db } = state.fb;
  const batch = F.writeBatch(db);
  if (u.username) {
    // Só solta o nome se ele ainda for desta pessoa
    const reserved = await F.getDoc(F.doc(db, 'usernames', u.username));
    if (reserved.exists() && reserved.data().uid === u.id) batch.delete(F.doc(db, 'usernames', u.username));
  }
  if (!alreadyReset) batch.delete(F.doc(db, 'users', u.id));
  batch.delete(F.doc(db, 'resets', u.id));
  batch.set(F.doc(F.collection(db, 'audit')), auditEntry('Conta excluída', personLabel(u)));
  await batch.commit();
  toast(`Conta de ${u.name} excluída.`, 'success');
}
