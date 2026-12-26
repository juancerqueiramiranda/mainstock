import { busy } from '../../components/busy.js';
import { $, clear, h } from '../../components/dom.js';
import { field, selectEl } from '../../components/field.js';
import { haptic } from '../../components/haptic.js';
import { closeModal, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { fmtDateTime } from '../../lib/format.js';
import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { friendlyError } from '../auth/authErrors.js';
import { TICKET_STATUS, TICKET_TYPES, isSupport } from './ticketRules.js';

let ticketUnsub = null;

export function openTicket(id) {
  const t = state.tickets.find((x) => x.id === id);
  if (!t) return;
  const { F, db } = state.fb;
  const support = isSupport();
  const mine = t.by === state.user.uid;
  const thread = h(
    'ol',
    { class: 'ticket-thread', 'aria-live': 'polite' },
    h('li', { class: 'muted small' }, 'Carregando a conversa…')
  );
  const reply = h('textarea', {
    maxlength: 2000,
    rows: 3,
    placeholder: support && !mine ? 'Escreva a resposta para a pessoa' : 'Escreva uma mensagem'
  });
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const statusPick = support
    ? selectEl(
        {},
        Object.entries(TICKET_STATUS).map(([value, label]) => ({ value, label })),
        t.status
      )
    : null;

  // Marca como lido
  const readField = support && !mine ? 'unreadForSupport' : 'unreadForUser';
  if (t[readField]) F.updateDoc(F.doc(db, 'tickets', id), { [readField]: false }).catch(() => {});

  const info = support
    ? h(
        'dl',
        { class: 'kv ticket-info' },
        h('div', {}, h('dt', {}, 'Quem abriu'), h('dd', {}, `${t.byName}${t.username ? ` (${t.username})` : ''}`)),
        h('div', {}, h('dt', {}, 'E-mail'), h('dd', {}, t.email)),
        h('div', {}, h('dt', {}, 'Tipo'), h('dd', {}, TICKET_TYPES[t.type] || t.type)),
        t.section ? h('div', {}, h('dt', {}, 'Estava em'), h('dd', {}, t.section)) : null,
        h('div', {}, h('dt', {}, 'Aparelho'), h('dd', {}, `${t.env || '—'} · versão ${t.version || '—'}`)),
        t.ua ? h('div', {}, h('dt', {}, 'Navegador'), h('dd', { class: 'small' }, t.ua)) : null,
        t.recentErrors ? h('div', {}, h('dt', {}, 'Erros recentes'), h('dd', { class: 'small' }, t.recentErrors)) : null
      )
    : h('p', { class: 'muted small' }, `${TICKET_TYPES[t.type] || ''} · aberto em ${fmtDateTime(t.at)}`);

  const send = async (event) => {
    event.preventDefault();
    errorEl.textContent = '';
    const text = reply.value.trim();
    const newStatus = statusPick ? statusPick.value : t.status === 'resolvido' ? 'aberto' : t.status;
    if (!text && (!statusPick || newStatus === t.status)) {
      errorEl.textContent = 'Escreva uma mensagem.';
      return;
    }
    haptic();
    await busy(event.submitter, async () => {
      try {
        const batch = F.writeBatch(db);
        if (text) {
          batch.set(F.doc(F.collection(db, 'tickets', id, 'messages')), {
            text,
            by: state.user.uid,
            byName: myName(),
            support,
            at: F.serverTimestamp()
          });
        }
        const answeringOther = support && !mine;
        batch.update(F.doc(db, 'tickets', id), {
          status: newStatus,
          unreadForSupport: answeringOther ? false : Boolean(text) || t.unreadForSupport === true,
          unreadForUser: answeringOther ? Boolean(text) || newStatus !== t.status : false,
          updatedAt: F.serverTimestamp()
        });
        await batch.commit();
        t.status = newStatus;
        reply.value = '';
        toast(text ? 'Mensagem enviada.' : 'Situação atualizada.', 'success');
      } catch (error) {
        haptic('erro');
        errorEl.textContent = friendlyError(error);
      }
    });
  };

  const closeBtn =
    !support && t.status !== 'resolvido'
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn btn-ghost',
            onclick: async (e) => {
              await busy(e.currentTarget, async () => {
                try {
                  await F.updateDoc(F.doc(db, 'tickets', id), {
                    status: 'resolvido',
                    unreadForSupport: true,
                    updatedAt: F.serverTimestamp()
                  });
                  toast('Chamado encerrado.', 'success');
                  closeModal();
                } catch (error) {
                  toast(friendlyError(error), 'error');
                }
              });
            }
          },
          'Já resolveu, encerrar'
        )
      : null;

  const form = h(
    'form',
    { class: 'stack-form ticket-reply', novalidate: true, onsubmit: send },
    statusPick ? field('Situação', statusPick) : null,
    field(
      support && !mine
        ? 'Responder'
        : t.status === 'resolvido'
          ? 'Mandar mensagem (reabre o chamado)'
          : 'Mandar mensagem',
      reply
    ),
    errorEl,
    h(
      'div',
      { class: 'modal-actions' },
      closeBtn,
      h('button', { type: 'submit', class: 'btn btn-primary' }, support && !mine ? 'Enviar resposta' : 'Enviar')
    )
  );

  openModal({ title: t.subject, body: h('div', { class: 'ticket-view' }, info, thread, form), wide: true });

  // Conversa em tempo real enquanto a janela estiver aberta
  if (ticketUnsub) ticketUnsub();
  ticketUnsub = F.onSnapshot(
    F.query(F.collection(db, 'tickets', id, 'messages'), F.orderBy('at', 'asc')),
    (snap) => {
      const msgs = snap.docs.map((d) => d.data());
      clear(
        thread,
        msgs.length
          ? msgs.map((m) =>
              h(
                'li',
                { class: `ticket-msg${m.support ? ' from-support' : ''}${m.by === state.user.uid ? ' mine' : ''}` },
                h(
                  'span',
                  { class: 'ticket-msg-head' },
                  h('strong', {}, m.support ? `${m.byName} · Suporte` : m.byName),
                  ' ',
                  h('span', { class: 'muted' }, fmtDateTime(m.at))
                ),
                h('p', {}, m.text)
              )
            )
          : h('li', { class: 'muted small' }, 'Sem mensagens.')
      );
      thread.scrollTop = thread.scrollHeight;
    },
    (error) => {
      reportError(error, 'conversa do chamado');
    }
  );
  const modal = $('#modal');
  const stop = () => {
    if (ticketUnsub) {
      ticketUnsub();
      ticketUnsub = null;
    }
    modal.removeEventListener('close', stop);
  };
  modal.addEventListener('close', stop);
}
