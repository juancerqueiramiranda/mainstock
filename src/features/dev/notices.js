import { h } from '../../components/dom.js';
import { field } from '../../components/field.js';
import { confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { isHexColor, readableText } from '../../lib/color.js';
import { state } from '../../lib/state.js';
import { auditEntry } from '../audit/auditEntry.js';
import { devCard, withBusy } from './devLayout.js';

// ---------- 4) Aviso geral, manutenção + 5) Forçar atualização ----------
async function saveConfig(changes, auditAction, auditDetail) {
  const { F, db } = state.fb;
  const batch = F.writeBatch(db);
  batch.set(
    F.doc(db, 'config', 'app'),
    { ...changes, updatedAt: F.serverTimestamp(), updatedBy: state.user.uid },
    { merge: true }
  );
  batch.set(F.doc(F.collection(db, 'audit')), auditEntry(auditAction, auditDetail));
  await batch.commit();
}

export function noticesPanel() {
  const cfg = state.config || {};
  const noticeText = h(
    'textarea',
    { maxlength: 300, rows: 3, placeholder: 'Ex.: O sistema vai ficar fora do ar hoje às 18h para manutenção.' },
    cfg.notice || ''
  );
  // Cor do aviso: cores prontas + qualquer cor (roda de cores do aparelho)
  const PRESETS = [
    ['#1d6fb8', 'Azul'],
    ['#2f8a6b', 'Verde'],
    ['#e0a43a', 'Amarelo'],
    ['#e8743b', 'Laranja'],
    ['#d2483f', 'Vermelho'],
    ['#d6457f', 'Rosa'],
    ['#7c5cd6', 'Roxo'],
    ['#0e2a47', 'Azul-escuro'],
    ['#4a5a6b', 'Cinza']
  ];
  let color = isHexColor(cfg.noticeColor)
    ? cfg.noticeColor.toLowerCase()
    : cfg.noticeTone === 'warn'
      ? '#e0a43a'
      : '#1d6fb8';
  const preview = h('div', { class: 'banner banner-custom notice-preview', 'aria-hidden': 'true' });
  const picker = h('input', { type: 'color', value: color, class: 'color-input', 'aria-label': 'Escolher outra cor' });
  const swatches = PRESETS.map(([hex, name]) =>
    h('button', {
      type: 'button',
      class: 'swatch',
      title: name,
      'aria-label': name,
      dataset: { color: hex },
      style: { backgroundColor: hex },
      onclick: () => setColor(hex)
    })
  );
  const custom = h(
    'label',
    { class: 'swatch swatch-custom', title: 'Escolher outra cor' },
    picker,
    h('span', { 'aria-hidden': 'true' }, '+')
  );
  function setColor(hex) {
    color = hex.toLowerCase();
    picker.value = color;
    const isPreset = PRESETS.some(([p]) => p === color);
    for (const sw of swatches) sw.setAttribute('aria-pressed', String(sw.dataset.color === color));
    custom.classList.toggle('is-on', !isPreset);
    custom.style.background = isPreset ? '' : color;
    custom.style.color = isPreset ? '' : readableText(color);
    preview.style.backgroundColor = color;
    preview.style.color = readableText(color);
    preview.textContent = noticeText.value.trim() || 'Assim o aviso vai aparecer para todo mundo.';
  }
  picker.addEventListener('input', () => setColor(picker.value));
  const tone = h('div', { class: 'color-field' }, h('div', { class: 'swatches' }, swatches, custom), preview);
  noticeText.addEventListener('input', () => setColor(color));
  setColor(color);
  const maintText = h(
    'textarea',
    { maxlength: 300, rows: 2, placeholder: 'Ex.: Estamos atualizando o sistema. Volte às 18h30.' },
    cfg.maintenanceMessage || ''
  );

  const publishNotice = async (e) => {
    const text = noticeText.value.trim();
    if (!text) {
      toast('Escreva o aviso.', 'error');
      return;
    }
    await withBusy(e, async () => {
      // noticeTone continua sendo gravado para versões antigas do sistema que ainda estejam abertas
      await saveConfig(
        { notice: text, noticeColor: color, noticeTone: color === '#e0a43a' ? 'warn' : 'info' },
        'Aviso geral publicado',
        text
      );
      toast('Aviso publicado para todos.', 'success');
    });
  };
  const removeNotice = async (e) =>
    withBusy(e, async () => {
      await saveConfig({ notice: '' }, 'Aviso geral removido', '');
      toast('Aviso removido.', 'success');
    });

  const toggleMaintenance = async (e) => {
    const turningOn = !cfg.maintenance;
    const ok = await confirmDialog({
      title: turningOn ? 'Ligar modo manutenção' : 'Desligar modo manutenção',
      message: turningOn
        ? 'Todo mundo, inclusive administradores, fica bloqueado até você desligar. Só você continua usando. Quem estiver com o sistema aberto vê a tela de manutenção na hora.'
        : 'O sistema volta a funcionar para todo mundo.',
      confirmLabel: turningOn ? 'Ligar manutenção' : 'Desligar manutenção',
      danger: turningOn
    });
    if (!ok) return;
    await withBusy(e, async () => {
      await saveConfig(
        { maintenance: turningOn, maintenanceMessage: maintText.value.trim() },
        turningOn ? 'Manutenção ligada' : 'Manutenção desligada',
        maintText.value.trim()
      );
      toast(turningOn ? 'Manutenção ligada.' : 'Manutenção desligada.', 'success');
    });
  };

  const forceReload = async (e) => {
    const ok = await confirmDialog({
      title: 'Atualizar todos agora',
      message:
        'Todos os computadores com o sistema aberto (site, app e programa de Windows) vão mostrar um aviso e recarregar em 10 segundos, pegando a versão mais recente.',
      confirmLabel: 'Atualizar todos'
    });
    if (!ok) return;
    await withBusy(e, async () => {
      const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      state.reloadToken = token; // você não precisa recarregar
      await saveConfig({ reloadToken: token }, 'Atualização forçada', `token ${token}`);
      toast('Pedido de atualização enviado para todos.', 'success');
    });
  };

  return h(
    'div',
    { class: 'dev-grid' },
    devCard(
      'Aviso geral',
      field('Mensagem', noticeText),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Cor'), tone),
      h(
        'div',
        { class: 'row-gap' },
        h(
          'button',
          { type: 'button', class: 'btn btn-primary', onclick: publishNotice },
          cfg.notice ? 'Atualizar aviso' : 'Publicar aviso'
        ),
        cfg.notice
          ? h('button', { type: 'button', class: 'btn btn-ghost', onclick: removeNotice }, 'Remover aviso')
          : null
      )
    ),
    devCard(
      'Modo manutenção',
      h('p', { class: `maint-state ${cfg.maintenance ? 'on' : ''}` }, cfg.maintenance ? 'Ligado' : 'Desligado'),
      field('Mensagem na tela de manutenção', maintText),
      h(
        'button',
        { type: 'button', class: `btn ${cfg.maintenance ? 'btn-primary' : 'btn-danger'}`, onclick: toggleMaintenance },
        cfg.maintenance ? 'Desligar manutenção' : 'Ligar manutenção'
      )
    ),
    devCard(
      'Forçar atualização',
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: forceReload }, 'Atualizar todos agora')
    )
  );
}
