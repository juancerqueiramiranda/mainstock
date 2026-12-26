import { $, clear, h } from '../../components/dom.js';
import { closeModal, confirmDialog, openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { downloadCsv, fmtDateTime, fmtNum, normalize, toDate } from '../../lib/format.js';
import { state } from '../../lib/state.js';
import { kv } from './devLayout.js';
import { devState } from './devState.js';

// ---------- 3) Registro de erros ----------
const SEEN_KEY = 'inv_dev_erros_vistos';

const seenAt = () => {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
};

export function markErrorsSeen() {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now()));
  } catch {
    /* sem armazenamento */
  }
}

export function renderErrorBadge() {
  const since = seenAt();
  const unseen =
    devState.tab === 'erros' && document.body.dataset.section === 'dev'
      ? 0
      : state.errors.filter((e) => (toDate(e.at)?.getTime() || Date.now()) > since).length;
  for (const id of ['#dev-badge', '#dev-tab-badge']) {
    const badge = $(id);
    if (!badge) continue;
    badge.textContent = unseen > 99 ? '99+' : unseen;
    badge.classList.toggle('hidden', !unseen);
  }
}

export function errorsPanel() {
  const rowsBox = h('tbody');
  const countEl = h('p', { class: 'muted small' });
  const search = h('input', {
    type: 'search',
    placeholder: 'Buscar por código, mensagem, pessoa ou tela',
    'aria-label': 'Buscar erros',
    maxlength: 80,
    value: devState.errorSearch
  });

  const paint = () => {
    const term = normalize(devState.errorSearch);
    const list = state.errors.filter(
      (e) => !term || normalize(`${e.code} ${e.message} ${e.where} ${e.username} ${e.email} ${e.env}`).includes(term)
    );
    countEl.textContent = state.errors.length
      ? `${fmtNum(list.length)} de ${fmtNum(state.errors.length)} erros registrados (os 500 mais recentes).`
      : '';
    if (!list.length) {
      clear(
        rowsBox,
        h(
          'tr',
          {},
          h(
            'td',
            { colspan: 5, class: 'empty' },
            state.errors.length ? 'Nada com essa busca.' : 'Nenhum erro registrado. Ótimo sinal.'
          )
        )
      );
      return;
    }
    clear(
      rowsBox,
      list.map((e) =>
        h(
          'tr',
          {
            class: 'clickable',
            tabindex: '0',
            onclick: () => showErrorDetails(e),
            onkeydown: (ev) => {
              if (ev.key === 'Enter') showErrorDetails(e);
            }
          },
          h('td', { class: 'nowrap' }, fmtDateTime(e.at)),
          h('td', {}, h('code', {}, e.code)),
          h('td', { class: 'muted cell-clip' }, e.message || '—'),
          h('td', {}, e.where || '—'),
          h('td', {}, e.username || e.email || '—')
        )
      )
    );
  };
  search.addEventListener('input', () => {
    devState.errorSearch = search.value;
    paint();
  });
  paint();

  const clearAll = async () => {
    if (!state.errors.length) return;
    const ok = await confirmDialog({
      title: 'Apagar registros de erro',
      message: `Apagar os ${fmtNum(state.errors.length)} registros? Isso não pode ser desfeito.`,
      confirmLabel: 'Apagar todos',
      danger: true
    });
    if (!ok) return;
    const { F, db } = state.fb;
    try {
      const ids = state.errors.map((e) => e.id);
      for (let i = 0; i < ids.length; i += 400) {
        const batch = F.writeBatch(db);
        for (const id of ids.slice(i, i + 400)) batch.delete(F.doc(db, 'errors', id));
        await batch.commit();
      }
      toast('Registros apagados.', 'success');
    } catch (error) {
      reportError(error, 'dev');
    }
  };

  errorsPanel.repaint = paint;
  return h(
    'div',
    {},
    h(
      'div',
      { class: 'toolbar' },
      search,
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => exportErrors() }, 'Exportar planilha'),
      h('button', { type: 'button', class: 'btn btn-danger-ghost', onclick: clearAll }, 'Apagar todos')
    ),
    countEl,
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        { class: 'table' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            ['Quando', 'Código', 'Mensagem', 'Onde', 'Quem'].map((t) => h('th', { scope: 'col' }, t))
          )
        ),
        rowsBox
      )
    )
  );
}

function showErrorDetails(e) {
  openModal({
    title: 'Detalhes do erro',
    wide: true,
    body: kv([
      ['Quando', fmtDateTime(e.at)],
      ['Código', e.code],
      ['Mensagem', e.message],
      ['Onde', e.where],
      ['Pessoa', [e.username, e.email].filter(Boolean).join(' · ')],
      ['UID', e.uid],
      ['Ambiente', e.env],
      ['Versão', e.version],
      ['Navegador', e.ua]
    ]),
    actions: [h('button', { type: 'button', class: 'btn btn-primary', onclick: closeModal }, 'Fechar')]
  });
}

function exportErrors() {
  const rows = [['Quando', 'Código', 'Mensagem', 'Onde', 'Usuário', 'E-mail', 'Ambiente', 'Versão', 'Navegador']];
  for (const e of state.errors)
    rows.push([fmtDateTime(e.at), e.code, e.message, e.where, e.username, e.email, e.env, e.version, e.ua]);
  downloadCsv(`erros-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}
