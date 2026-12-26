import { busy } from '../../components/busy.js';
import { $, clear, h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { closeModal, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { fmtDay } from '../../lib/dates.js';
import { fmtNum } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { friendlyError } from '../auth/authErrors.js';
import { openMovement } from '../movements/movementForm.js';
import { EXPIRY_TABS, EXPIRY_WARN_DAYS, daysUntil, distanceLabel } from './expiry.js';
import { validityField } from './expiryField.js';

// Só trocar a data de validade (painel de validade e menu Mais do produto)
export function openExpiryEdit(p) {
  if (state.level < 2) return;
  const validity = validityField(p.expiresAt || '');
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const save = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Salvar validade');
  const onsubmit = async (event) => {
    event.preventDefault();
    errorEl.textContent = '';
    const expiresAt = validity.read();
    if (expiresAt === null) {
      errorEl.textContent = 'Não entendi a data. Digite assim: 31/03/2027 ou 03/2027.';
      return;
    }
    if (expiresAt === (p.expiresAt || '')) {
      closeModal();
      return;
    }
    const { F, db } = state.fb;
    await busy(save, async () => {
      try {
        await F.updateDoc(F.doc(db, 'products', p.id), {
          expiresAt,
          updatedAt: F.serverTimestamp(),
          updatedBy: state.user.uid
        });
        closeModal();
        toast(expiresAt ? `Validade de ${p.name}: ${fmtDay(expiresAt)}.` : `${p.name} ficou sem validade.`, 'success');
      } catch (error) {
        errorEl.textContent = friendlyError(error);
      }
    });
  };
  const form = h(
    'form',
    { class: 'stack-form', novalidate: true, onsubmit },
    h('p', { class: 'move-product' }, h('strong', {}, p.name), ` · ${fmtNum(p.quantity)} ${p.unit || 'un'} em estoque`),
    field('Validade', validity.wrap, 'Se o que vencia já saiu do estoque, coloque a data do que sobrou.'),
    errorEl,
    h(
      'div',
      { class: 'modal-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'),
      save
    )
  );
  openModal({ title: 'Mudar validade', body: form });
  validity.text.focus();
}

// Painel: validade em faixas (Vencidos, Esta semana, Este mês, 3 meses)
export function renderExpiryPanel() {
  const panel = $('#expiry-panel');
  panel.classList.toggle('hidden', !state.products.some((p) => p.expiresAt));
  const groups = Object.fromEntries(EXPIRY_TABS.map((t) => [t.key, []]));
  for (const p of state.products) {
    if (!p.expiresAt || (Number(p.quantity) || 0) <= 0) continue;
    const tab = EXPIRY_TABS.find((t) => t.test(daysUntil(p.expiresAt)));
    if (tab) groups[tab.key].push(p);
  }
  for (const list of Object.values(groups)) list.sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  // Abre na primeira faixa com produtos, até a pessoa escolher outra
  if (!state.expiryTabPicked || !state.expiryTab) {
    state.expiryTab = EXPIRY_TABS.find((t) => groups[t.key].length)?.key || 'vencidos';
  }
  clear(
    $('#expiry-tabs'),
    EXPIRY_TABS.map((t) =>
      h(
        'button',
        {
          type: 'button',
          class: `chip chip-sm exp-tab exp-tab-${t.key}`,
          'aria-pressed': String(state.expiryTab === t.key),
          onclick: () => {
            state.expiryTab = t.key;
            state.expiryTabPicked = true;
            state.expiryShowAll = false;
            renderExpiryPanel();
          }
        },
        t.label,
        h('span', { class: 'exp-tab-count' }, fmtNum(groups[t.key].length))
      )
    )
  );

  const items = groups[state.expiryTab];
  const canAct = state.level >= 2;
  const shown = state.expiryShowAll ? items : items.slice(0, 8);
  clear(
    $('#expiry-list'),
    items.length
      ? shown.map((p) => {
          const days = daysUntil(p.expiresAt);
          const tone = days <= 0 ? 'out' : days <= EXPIRY_WARN_DAYS ? 'low' : 'ok';
          return h(
            'li',
            { class: 'exp-item' },
            h(
              'div',
              { class: 'list-main' },
              h('strong', {}, p.name),
              h(
                'span',
                { class: 'muted small' },
                `${fmtNum(p.quantity)} ${p.unit || 'un'} · vence ${fmtDay(p.expiresAt)}`
              )
            ),
            h(
              'div',
              { class: 'exp-item-side' },
              h(
                'span',
                { class: `exp-badge ${tone}` },
                distanceLabel(days).replace(/^./, (c) => c.toUpperCase())
              ),
              canAct
                ? h(
                    'div',
                    { class: 'exp-actions' },
                    h(
                      'button',
                      { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => openExpiryEdit(p) },
                      'Mudar data'
                    ),
                    h(
                      'button',
                      { type: 'button', class: 'btn btn-sm btn-ghost', onclick: () => openMovement(p, 'saida') },
                      'Saída'
                    )
                  )
                : null
            )
          );
        })
      : h(
          'li',
          { class: 'empty' },
          {
            vencidos: 'Nenhum produto vencido em estoque.',
            semana: 'Nada vence nos próximos 7 dias.',
            mes: 'Nada vence entre 8 e 30 dias.',
            tres: 'Nada vence entre 1 e 3 meses.'
          }[state.expiryTab]
        )
  );
  const more = $('#expiry-more');
  more.classList.toggle('hidden', items.length <= 8);
  more.textContent = state.expiryShowAll ? 'Mostrar menos' : `Ver todos os ${fmtNum(items.length)}`;
}
