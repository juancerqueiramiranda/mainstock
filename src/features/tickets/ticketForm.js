import { busy } from '../../components/busy.js';
import { h } from '../../components/dom.js';
import { field, selectEl } from '../../components/field.js';
import { haptic } from '../../components/haptic.js';
import { closeModal, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { isMobileDevice } from '../../lib/device.js';
import { recentErrors } from '../../lib/errorLog.js';
import { myName } from '../../lib/lookups.js';
import { state } from '../../lib/state.js';
import { APP_VERSION } from '../../lib/version.js';
import { friendlyError } from '../auth/authErrors.js';
import { isDesktopApp } from '../auth/googleLogin.js';
import { SECTION_NAMES, TICKET_TYPES, isSupport } from './ticketRules.js';

export function openTicketForm() {
  const type = selectEl(
    { required: true },
    [
      { value: '', label: 'Escolha o tipo' },
      ...Object.entries(TICKET_TYPES).map(([value, label]) => ({ value, label }))
    ],
    ''
  );
  const subject = h('input', {
    type: 'text',
    maxlength: 100,
    required: true,
    placeholder: 'Ex.: Não consigo dar saída no papel A4'
  });
  const text = h('textarea', {
    maxlength: 2000,
    rows: 5,
    required: true,
    placeholder: 'Conte o que aconteceu, o que você estava tentando fazer e, se der, o que apareceu na tela.'
  });
  const errorEl = h('p', { class: 'form-error', role: 'alert' });
  const from = SECTION_NAMES[state.prevSection] || '';
  const form = h(
    'form',
    { class: 'stack-form', novalidate: true, onsubmit: (e) => saveTicket(e, { type, subject, text }, errorEl) },
    field('Tipo', type),
    field('Assunto', subject),
    field('O que aconteceu?', text),
    h(
      'p',
      { class: 'muted small' },
      `Junto com o chamado vão, sozinhos, ${from ? `a tela em que você estava (${from}), ` : ''}o tipo de aparelho e a versão do sistema, para ajudar a entender o problema.`
    ),
    errorEl,
    h(
      'div',
      { class: 'modal-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: closeModal }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn-primary' }, 'Enviar chamado')
    )
  );
  openModal({ title: 'Abrir chamado', body: form });
}

async function saveTicket(event, f, errorEl) {
  event.preventDefault();
  errorEl.textContent = '';
  const subject = f.subject.value.trim();
  const text = f.text.value.trim();
  const fail = (msg) => {
    haptic('erro');
    errorEl.textContent = msg;
  };
  if (!f.type.value) return fail('Escolha o tipo do chamado.');
  if (!subject) return fail('Escreva o assunto.');
  if (!text) return fail('Conte o que aconteceu.');
  haptic();
  const { F, db } = state.fb;
  await busy(event.submitter, async () => {
    try {
      const ref = F.doc(F.collection(db, 'tickets'));
      const batch = F.writeBatch(db);
      batch.set(ref, {
        type: f.type.value,
        subject,
        status: 'aberto',
        by: state.user.uid,
        byName: myName(),
        username: state.profile?.username || '',
        email: state.user.email,
        section: SECTION_NAMES[state.prevSection] || '',
        env: isDesktopApp() ? 'programa' : isMobileDevice() ? 'celular' : 'navegador',
        version: APP_VERSION,
        ua: navigator.userAgent.slice(0, 220),
        recentErrors: recentErrors.join(' | ').slice(0, 600),
        unreadForSupport: true,
        unreadForUser: false,
        at: F.serverTimestamp(),
        updatedAt: F.serverTimestamp()
      });
      batch.set(F.doc(F.collection(db, 'tickets', ref.id, 'messages')), {
        text,
        by: state.user.uid,
        byName: myName(),
        support: isSupport(),
        at: F.serverTimestamp()
      });
      await batch.commit();
      closeModal();
      toast('Chamado enviado. A resposta aparece aqui em Chamados.', 'success');
    } catch (error) {
      haptic('erro');
      errorEl.textContent = friendlyError(error);
    }
  });
}
