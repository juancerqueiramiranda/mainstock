import { h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { closeModal, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { fmtNum } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { auditEntry } from '../audit/auditEntry.js';
import { makeBackup } from './backup.js';
import { renderDev } from './devPanel.js';

// ---------- Reset do sistema (limpar dados de teste antes de entregar) ----------
const RESET_OPTIONS = [
  {
    key: 'estoque',
    label: 'Produtos, movimentações e empréstimos',
    collections: ['products', 'movements', 'loans'],
    on: true
  },
  { key: 'cadastros', label: 'Grupos e setores', collections: ['categories', 'groups'], on: true },
  { key: 'historico', label: 'Histórico', collections: ['audit'], on: true },
  { key: 'erros', label: 'Registro de erros', collections: ['errors'], on: true },
  { key: 'avisos', label: 'Aviso geral e modo manutenção', config: true, on: true },
  { key: 'contas', label: 'Contas de outras pessoas (a sua fica)', users: true, on: false }
];

export function resetCard() {
  const boxes = RESET_OPTIONS.map((opt) => ({ opt, input: h('input', { type: 'checkbox', checked: opt.on }) }));
  const backupBox = h('input', { type: 'checkbox', checked: true });
  const logBox = h('input', { type: 'checkbox', checked: true });
  const button = h('button', { type: 'button', class: 'btn btn-danger' }, 'Resetar');
  button.addEventListener('click', () => {
    const chosen = boxes.filter((b) => b.input.checked).map((b) => b.opt);
    if (!chosen.length) {
      toast('Marque o que quer apagar.', 'error');
      return;
    }
    confirmReset(chosen, backupBox.checked, logBox.checked);
  });
  return h(
    'article',
    { class: 'panel dev-card dev-wide reset-card' },
    h('h2', {}, 'Resetar o sistema'),
    h(
      'div',
      { class: 'reset-options' },
      boxes.map(({ opt, input }) => h('label', { class: 'check' }, input, h('span', {}, opt.label)))
    ),
    h('label', { class: 'check reset-backup' }, backupBox, h('span', {}, 'Baixar backup antes de apagar')),
    h('label', { class: 'check reset-log' }, logBox, h('span', {}, 'Registrar o reset no Histórico')),
    h(
      'p',
      { class: 'muted small reset-hint' },
      'Desmarque para entregar o sistema limpo, sem nenhum registro de quem resetou.'
    ),
    button
  );
}

function confirmReset(chosen, withBackup, logIt) {
  const typed = h('input', {
    type: 'text',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: 'RESETAR',
    'aria-label': 'Digite RESETAR para confirmar'
  });
  const go = h('button', { type: 'button', class: 'btn btn-danger', disabled: true }, 'Apagar agora');
  const progress = h('p', { class: 'muted small', 'aria-live': 'polite' });
  typed.addEventListener('input', () => {
    go.disabled = typed.value.trim().toUpperCase() !== 'RESETAR';
  });
  go.addEventListener('click', async () => {
    go.disabled = true;
    typed.disabled = true;
    try {
      await runReset(chosen, withBackup, logIt, (text) => {
        progress.textContent = text;
      });
      closeModal();
      toast('Sistema resetado.', 'success');
      renderDev();
    } catch (error) {
      progress.textContent =
        'O reset parou no meio. O que já foi apagado continua apagado; tente de novo para terminar.';
      reportError(error, 'dev');
      typed.disabled = false;
    }
  });
  openModal({
    title: 'Resetar o sistema',
    body: h(
      'div',
      { class: 'stack-form' },
      h('p', {}, 'Vai ser apagado:'),
      h(
        'ul',
        { class: 'reset-list' },
        chosen.map((o) => h('li', {}, o.label))
      ),
      h(
        'p',
        { class: 'small' },
        withBackup ? 'Um backup será baixado antes.' : h('strong', {}, 'Sem backup: não dá para desfazer.')
      ),
      h(
        'p',
        { class: 'small' },
        logIt ? 'Fica registrado no Histórico que você resetou.' : 'Não fica nenhum registro do reset no Histórico.'
      ),
      field('Digite RESETAR para confirmar', typed),
      progress
    ),
    actions: [h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'), go]
  });
}

async function deleteAll(collectionName, onProgress, filter = () => true) {
  const { F, db } = state.fb;
  const snap = await F.getDocs(F.collection(db, collectionName));
  const docs = snap.docs.filter(filter);
  for (let i = 0; i < docs.length; i += 400) {
    const batch = F.writeBatch(db);
    for (const d of docs.slice(i, i + 400)) batch.delete(F.doc(db, collectionName, d.id));
    await batch.commit();
    onProgress(Math.min(i + 400, docs.length), docs.length);
  }
  return docs;
}

const LABELS = {
  products: 'produtos',
  movements: 'movimentações',
  loans: 'empréstimos',
  categories: 'grupos',
  groups: 'setores',
  audit: 'registros do histórico',
  errors: 'erros'
};

async function runReset(chosen, withBackup, logIt, say) {
  const { F, db } = state.fb;
  if (withBackup) {
    say('Baixando backup…');
    await makeBackup({ silent: !logIt });
  }
  const done = [];
  for (const opt of chosen) {
    for (const name of opt.collections || []) {
      say(`Apagando ${LABELS[name]}…`);
      const docs = await deleteAll(name, (n, total) =>
        say(`Apagando ${LABELS[name]}… ${fmtNum(n)} de ${fmtNum(total)}`)
      );
      done.push(`${docs.length} ${LABELS[name]}`);
    }
    if (opt.config) {
      say('Limpando aviso e manutenção…');
      await F.setDoc(
        F.doc(db, 'config', 'app'),
        {
          notice: '',
          noticeTone: 'info',
          maintenance: false,
          maintenanceMessage: '',
          updatedAt: F.serverTimestamp(),
          updatedBy: state.user.uid
        },
        { merge: true }
      );
      done.push('aviso e manutenção');
    }
    if (opt.users) {
      say('Apagando contas…');
      const me = state.user.uid;
      const snap = await F.getDocs(F.collection(db, 'users'));
      const others = snap.docs.filter((d) => d.id !== me);
      for (const d of others) {
        const username = d.data().username;
        if (username) {
          try {
            await F.deleteDoc(F.doc(db, 'usernames', username));
          } catch {
            /* nome já liberado */
          }
        }
        await F.deleteDoc(F.doc(db, 'users', d.id));
      }
      // Perfis resetados que ainda não refizeram o cadastro: solta o nome e apaga os dados guardados
      const resets = await F.getDocs(F.collection(db, 'resets')).catch(() => ({ docs: [], size: 0 }));
      for (const d of resets.docs.filter((r) => r.id !== me)) {
        const username = d.data().username;
        if (username) {
          try {
            await F.deleteDoc(F.doc(db, 'usernames', username));
          } catch {
            /* nome já liberado */
          }
        }
        await F.deleteDoc(F.doc(db, 'resets', d.id));
      }
      done.push(`${others.length + resets.size} contas`);
    }
  }
  // Primeiro registro do histórico novo (a não ser que o Dev tenha escolhido não registrar)
  if (logIt) await F.addDoc(F.collection(db, 'audit'), auditEntry('Sistema resetado', done.join(', ')));
}
