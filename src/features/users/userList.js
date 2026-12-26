import { $, clear, h } from '../../components/dom.js';
import { selectEl } from '../../components/field.js';
import { confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { fmtDate } from '../../lib/format.js';
import { ROLES } from '../../lib/roles.js';
import { state } from '../../lib/state.js';
import { auditEntry } from '../audit/auditEntry.js';
import { DEV_SECTOR, TI_SECTOR, isAdminEmail, isDevEmail, sectorOptions } from '../auth/accounts.js';
import { confirmDeleteUser, confirmResetUser } from './userRemoval.js';

export function renderPendingBadge() {
  const pending = state.users.filter((u) => u.role === 'pendente' && u.active).length;
  const badge = $('#pending-badge');
  badge.textContent = pending;
  badge.classList.toggle('hidden', !pending);
  const notice = $('#pending-notice');
  notice.classList.toggle('hidden', !pending);
  clear(
    notice,
    h(
      'span',
      {},
      h('strong', {}, pending === 1 ? '1 pessoa aguardando liberação.' : `${pending} pessoas aguardando liberação.`),
      ' Escolha o nível de acesso de cada uma.'
    ),
    h('span', { class: 'notice-go' }, 'Ver pessoas')
  );
}

function renderRolesLegend() {
  const legend = $('#roles-legend');
  if (!legend || legend.childElementCount) return;
  clear(
    legend,
    ['leitor', 'operador', 'gestor', 'admin'].map((key) =>
      h(
        'div',
        {},
        h('dt', {}, h('span', { class: `role-chip role-${key}` }, ROLES[key].label)),
        h('dd', {}, ROLES[key].desc)
      )
    )
  );
}

export function renderUsers() {
  if (state.level < 4) return;
  renderRolesLegend();
  const sorted = [...state.users].sort((a, b) => (a.role === 'pendente' ? -1 : 0) - (b.role === 'pendente' ? -1 : 0));
  // Resetados que ainda não refizeram o cadastro (se já refizeram, o perfil novo aparece no lugar)
  const resets = state.resets.filter((r) => !state.users.some((u) => u.id === r.id));
  if (!sorted.length && !resets.length) {
    clear($('#user-rows'), h('tr', {}, h('td', { colspan: 5, class: 'empty' }, 'Ninguém cadastrado ainda.')));
    return;
  }
  clear(
    $('#user-rows'),
    sorted
      .map((u) => {
        const isMe = u.id === state.user.uid;
        const locked = isMe || isAdminEmail(u.email) || isDevEmail(u.email);
        const roleSelect = isDevEmail(u.email)
          ? h('span', { class: 'role-chip role-dev' }, ROLES.dev.label)
          : selectEl(
              { 'aria-label': `Nível de acesso de ${u.name}`, disabled: locked },
              Object.entries(ROLES)
                .filter(([value]) => value !== 'dev')
                .map(([value, r]) => ({ value, label: r.label })),
              u.role
            );
        if (roleSelect.tagName !== 'SELECT') roleSelect.options = [];
        for (const option of roleSelect.options || []) option.title = ROLES[option.value]?.desc || '';
        const roleDesc = h('span', { class: 'role-desc' }, ROLES[isDevEmail(u.email) ? 'dev' : u.role]?.desc || '');
        roleSelect.addEventListener('change', () => {
          roleDesc.textContent = ROLES[roleSelect.value]?.desc || '';
        });
        roleSelect.addEventListener('change', () =>
          changeUser(
            u,
            { role: roleSelect.value },
            `Nível de ${u.name}: ${ROLES[u.role]?.label} → ${ROLES[roleSelect.value].label}`,
            roleSelect
          )
        );
        const statusBtn = h(
          'button',
          {
            type: 'button',
            class: `btn btn-sm ${u.active ? 'btn-ghost' : 'btn-primary'}`,
            disabled: locked,
            onclick: async () => {
              const ok = await confirmDialog({
                title: u.active ? 'Desativar acesso' : 'Reativar acesso',
                message: u.active
                  ? `${u.name} não vai mais conseguir ver o inventário.`
                  : `${u.name} volta a acessar com o nível ${ROLES[u.role]?.label}.`,
                confirmLabel: u.active ? 'Desativar' : 'Reativar',
                danger: u.active
              });
              if (ok)
                changeUser(u, { active: !u.active }, `${u.name}: acesso ${u.active ? 'desativado' : 'reativado'}`);
            }
          },
          u.active ? 'Desativar' : 'Reativar'
        );
        // Setor Desenvolvedor: só o Dev reseta ou exclui (as regras do servidor garantem)
        const canRemove = !locked && (state.realLevel >= 5 || u.sector !== DEV_SECTOR);
        const menu = canRemove
          ? h(
              'details',
              { class: 'more' },
              h('summary', { class: 'btn btn-sm btn-ghost', 'aria-label': `Mais ações para ${u.name}` }, 'Mais'),
              h(
                'div',
                { class: 'more-menu', role: 'menu' },
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    onclick: () => {
                      menu.open = false;
                      confirmResetUser(u);
                    }
                  },
                  'Resetar perfil'
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'menuitem',
                    class: 'danger',
                    onclick: () => {
                      menu.open = false;
                      confirmDeleteUser(u);
                    }
                  },
                  'Excluir conta'
                )
              )
            )
          : null;

        return h(
          'tr',
          { class: u.role === 'pendente' && u.active ? 'row-pending' : u.active ? '' : 'row-off' },
          h(
            'td',
            { class: 'card-title' },
            h('strong', { class: 'cell-title' }, u.name, isMe ? ' (você)' : ''),
            h('span', { class: 'cell-sub' }, [u.username, u.email].filter(Boolean).join(' · '))
          ),
          h('td', { 'data-label': 'Setor' }, sectorCell(u)),
          h(
            'td',
            { 'data-label': 'Nível' },
            roleSelect,
            u.role === 'pendente' && u.active
              ? h('span', { class: 'hint-inline' }, 'Escolha um nível para liberar')
              : roleDesc
          ),
          h(
            'td',
            { 'data-label': 'Situação' },
            h(
              'div',
              { class: 'status-group' },
              h('span', { class: `status ${u.active ? 'on' : 'off'}` }, u.active ? 'Ativo' : 'Desativado'),
              h('div', { class: 'status-actions' }, statusBtn, menu)
            )
          ),
          h('td', { class: 'nowrap muted', 'data-label': 'Desde' }, fmtDate(u.createdAt))
        );
      })
      .concat(resets.map(resetRow))
  );
}

// Linha de quem foi resetado e ainda não entrou para refazer o cadastro
function resetRow(r) {
  const person = { id: r.id, name: r.name || r.email, username: r.username, email: r.email, sector: r.sector };
  const canRemove = state.realLevel >= 5 || r.sector !== DEV_SECTOR;
  const menu = canRemove
    ? h(
        'details',
        { class: 'more' },
        h('summary', { class: 'btn btn-sm btn-ghost', 'aria-label': `Mais ações para ${person.name}` }, 'Mais'),
        h(
          'div',
          { class: 'more-menu', role: 'menu' },
          h(
            'button',
            {
              type: 'button',
              role: 'menuitem',
              class: 'danger',
              onclick: () => {
                menu.open = false;
                confirmDeleteUser(person, true);
              }
            },
            'Excluir conta'
          )
        )
      )
    : null;
  return h(
    'tr',
    { class: 'row-reset' },
    h(
      'td',
      { class: 'card-title' },
      h('strong', { class: 'cell-title' }, person.name),
      h('span', { class: 'cell-sub' }, [r.username, r.email].filter(Boolean).join(' · '))
    ),
    h('td', { 'data-label': 'Setor' }, r.sector || h('span', { class: 'muted' }, '—')),
    h(
      'td',
      { 'data-label': 'Nível' },
      h('span', { class: 'role-chip role-reset' }, 'Resetado'),
      h(
        'span',
        { class: 'hint-inline' },
        `Esperando a pessoa entrar e confirmar os dados${r.previousRole && ROLES[r.previousRole] ? `. Antes era ${ROLES[r.previousRole].label}` : ''}.`
      )
    ),
    h(
      'td',
      { 'data-label': 'Situação' },
      h(
        'div',
        { class: 'status-group' },
        h('span', { class: 'status off' }, 'Resetado'),
        menu ? h('div', { class: 'status-actions' }, menu) : null
      )
    ),
    h('td', { class: 'nowrap muted', 'data-label': 'Desde' }, fmtDate(r.at))
  );
}

function sectorCell(u) {
  const chip = (text) => (text === DEV_SECTOR ? h('span', { class: 'role-chip role-dev' }, text) : text);
  // Quem é da TI e já foi liberado atende os chamados: o aviso deixa isso à vista para o admin
  const tiHint =
    u.sector === TI_SECTOR && u.active && ROLES[u.role]?.level >= 1
      ? h('span', { class: 'role-desc' }, 'Atende os chamados')
      : null;
  const isDevOnly = state.realLevel < 5 && u.sector === DEV_SECTOR;
  if (state.realLevel < 4 || state.viewAs || isDevOnly)
    return h('span', {}, u.sector ? chip(u.sector) : h('span', { class: 'muted' }, '—'), tiHint);
  // Admin muda o setor de qualquer um (é assim que alguém entra ou sai da TI); o setor Desenvolvedor é só do Dev
  const options = [...sectorOptions(), ...(state.realLevel >= 5 ? [DEV_SECTOR] : [])];
  if (u.sector && !options.includes(u.sector)) options.unshift(u.sector);
  const select = selectEl(
    { 'aria-label': `Setor de ${u.name}`, class: u.sector === DEV_SECTOR ? 'sector-dev' : '' },
    [...(u.sector ? [] : [{ value: '', label: '—' }]), ...options.map((v) => ({ value: v, label: v }))],
    u.sector || ''
  );
  select.addEventListener('change', async () => {
    if (!select.value) return;
    const intoTi = select.value === TI_SECTOR && u.sector !== TI_SECTOR;
    const outOfTi = u.sector === TI_SECTOR && select.value !== TI_SECTOR;
    if (intoTi || outOfTi) {
      const ok = await confirmDialog({
        title: intoTi ? 'Colocar na TI' : 'Tirar da TI',
        message: intoTi
          ? `${u.name} vai poder ler, responder e resolver os chamados de todo mundo${u.role === 'pendente' ? ' assim que o acesso for liberado' : ''}.`
          : `${u.name} deixa de ver os chamados das outras pessoas.`,
        confirmLabel: intoTi ? 'Colocar na TI' : 'Tirar da TI'
      });
      if (!ok) {
        select.value = u.sector || '';
        return;
      }
    }
    changeUser(u, { sector: select.value }, `Setor de ${u.name}: ${u.sector || '—'} → ${select.value}`, null);
  });
  return h('span', {}, select, tiHint);
}

async function changeUser(u, changes, detail, selectToRevert) {
  const { F, db } = state.fb;
  try {
    const batch = F.writeBatch(db);
    batch.update(F.doc(db, 'users', u.id), { ...changes, updatedAt: F.serverTimestamp() });
    batch.set(F.doc(F.collection(db, 'audit')), auditEntry('Acesso alterado', detail));
    await batch.commit();
    toast('sector' in changes ? 'Setor atualizado.' : 'Acesso atualizado.', 'success');
  } catch (error) {
    if (selectToRevert) selectToRevert.value = u.role;
    reportError(error);
  }
}
