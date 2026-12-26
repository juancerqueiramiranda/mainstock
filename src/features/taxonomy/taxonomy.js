import { busy } from '../../components/busy.js';
import { $, clear, h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { closeModal, confirmDialog, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { normalize } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { capital } from '../../lib/text.js';
import { auditEntry } from '../audit/auditEntry.js';
import { friendlyError } from '../auth/authErrors.js';

export function renderTaxonomy() {
  if (state.level < 3) return;
  renderTaxonomyList('categories', $('#category-list'), 'categoryId', 'grupo');
  renderTaxonomyList('groups', $('#group-list'), 'groupId', 'setor');
}

function renderTaxonomyList(collectionName, listEl, key, noun) {
  const items = state[collectionName];
  if (!items.length) {
    clear(
      listEl,
      h(
        'li',
        { class: 'empty empty-suggest' },
        h('span', {}, `Nenhum ${noun} ainda.`),
        h(
          'button',
          { type: 'button', class: 'btn btn-sm btn-ghost', onclick: (e) => addSuggestions(e, collectionName, noun) },
          `Adicionar ${noun === 'grupo' ? 'grupos' : 'setores'} comuns`
        )
      )
    );
    return;
  }
  clear(
    listEl,
    items.map((item) => {
      const used = state.products.filter((p) => p[key] === item.id).length;
      return h(
        'li',
        {},
        h(
          'div',
          { class: 'list-main' },
          h('strong', {}, item.name),
          h('span', { class: 'muted small' }, used ? `${used} ${used === 1 ? 'produto' : 'produtos'}` : 'Sem produtos')
        ),
        h(
          'div',
          { class: 'row-actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-ghost',
              onclick: () => renameTaxonomy(collectionName, item, noun)
            },
            'Renomear'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-sm btn-danger-ghost',
              onclick: () => deleteTaxonomy(collectionName, item, used, noun)
            },
            'Excluir'
          )
        )
      );
    })
  );
}

const SUGGESTIONS = {
  categories: [
    'Papelaria',
    'Limpeza',
    'Informática',
    'Escritório',
    'Copa e cozinha',
    'Manutenção',
    'Embalagem',
    'Ferramentas'
  ],
  groups: [
    'Administrativo',
    'Financeiro',
    'Recursos humanos',
    'Compras',
    'Comercial',
    'Produção',
    'Logística',
    'Almoxarifado',
    'Manutenção',
    'Tecnologia (TI)'
  ]
};

async function addSuggestions(event, collectionName, noun) {
  const { F, db } = state.fb;
  await busy(event.currentTarget, async () => {
    try {
      const batch = F.writeBatch(db);
      for (const name of SUGGESTIONS[collectionName]) {
        batch.set(F.doc(F.collection(db, collectionName)), {
          name,
          updatedAt: F.serverTimestamp(),
          updatedBy: state.user.uid
        });
      }
      batch.set(
        F.doc(F.collection(db, 'audit')),
        auditEntry(
          `${noun === 'grupo' ? 'Grupos' : 'Setores'} sugeridos adicionados`,
          SUGGESTIONS[collectionName].join(', ')
        )
      );
      await batch.commit();
      toast('Pronto. Renomeie ou exclua o que não servir.', 'success');
    } catch (error) {
      reportError(error);
    }
  });
}

export async function addTaxonomy(event, collectionName, input, noun) {
  event.preventDefault();
  const name = input.value.trim().slice(0, 60);
  if (!name) return;
  if (state[collectionName].some((c) => normalize(c.name) === normalize(name))) {
    toast(`Já existe um ${noun} com esse nome.`, 'error');
    return;
  }
  const { F, db } = state.fb;
  try {
    const batch = F.writeBatch(db);
    batch.set(F.doc(F.collection(db, collectionName)), {
      name,
      updatedAt: F.serverTimestamp(),
      updatedBy: state.user.uid
    });
    batch.set(F.doc(F.collection(db, 'audit')), auditEntry(`${capital(noun)} criado`, name));
    await batch.commit();
    input.value = '';
    input.focus();
  } catch (error) {
    reportError(error);
  }
}

function renameTaxonomy(collectionName, item, noun) {
  const input = h('input', { type: 'text', maxlength: 60, required: true, value: item.name });
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const form = h(
    'form',
    {
      class: 'stack-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || name === item.name) {
          closeModal();
          return;
        }
        const { F, db } = state.fb;
        try {
          const batch = F.writeBatch(db);
          batch.update(F.doc(db, collectionName, item.id), {
            name,
            updatedAt: F.serverTimestamp(),
            updatedBy: state.user.uid
          });
          batch.set(
            F.doc(F.collection(db, 'audit')),
            auditEntry(`${capital(noun)} renomeado`, `${item.name} → ${name}`)
          );
          await batch.commit();
          closeModal();
        } catch (error) {
          errorEl.textContent = friendlyError(error);
        }
      }
    },
    field('Novo nome', input),
    errorEl,
    h(
      'div',
      { class: 'modal-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Renomear')
    )
  );
  openModal({ title: `Renomear ${noun}`, body: form });
}

async function deleteTaxonomy(collectionName, item, used, noun) {
  if (used) {
    toast(
      `"${item.name}" ainda tem ${used} ${used === 1 ? 'produto' : 'produtos'}. Mude esses produtos para outro ${noun} antes de excluir.`,
      'error'
    );
    return;
  }
  const ok = await confirmDialog({
    title: `Excluir ${noun}`,
    message: `Excluir "${item.name}"?`,
    confirmLabel: 'Excluir',
    danger: true
  });
  if (!ok) return;
  const { F, db } = state.fb;
  try {
    const batch = F.writeBatch(db);
    batch.delete(F.doc(db, collectionName, item.id));
    batch.set(F.doc(F.collection(db, 'audit')), auditEntry(`${capital(noun)} excluído`, item.name));
    await batch.commit();
  } catch (error) {
    reportError(error);
  }
}
