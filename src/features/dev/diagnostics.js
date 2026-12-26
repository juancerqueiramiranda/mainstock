import { clear, h } from '../../components/dom.js';
import { field, selectEl } from '../../components/field.js';
import { confirmDialog } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { SDK_VERSION } from '../../lib/firebase.js';
import { fmtDateTime, fmtNum } from '../../lib/format.js';
import { ROLES } from '../../lib/roles.js';
import { state } from '../../lib/state.js';
import { APP_VERSION } from '../../lib/version.js';
import { isDesktopApp } from '../auth/googleLogin.js';
import { devCard, kv } from './devLayout.js';
import { setViewAs } from './devMode.js';

// ---------- 1) Diagnóstico + 2) Ver como ----------
function environment() {
  if (isDesktopApp()) return 'Programa de Windows';
  if (window.matchMedia('(display-mode: standalone)').matches) return 'App instalado (navegador)';
  return 'Navegador';
}

function browserName() {
  const ua = navigator.userAgent;
  const m = ua.match(/(Edg|OPR|Chrome|Firefox|Safari)\/([\d.]+)/);
  const names = { Edg: 'Edge', OPR: 'Opera', Chrome: 'Chrome', Firefox: 'Firefox', Safari: 'Safari' };
  return m ? `${names[m[1]]} ${m[2].split('.')[0]}` : 'Desconhecido';
}

export function diagnosticsPanel() {
  const viewSelect = selectEl(
    { 'aria-label': 'Ver o sistema como' },
    [
      { value: '', label: 'Desenvolvedor (você)' },
      { value: '4', label: 'Administrador' },
      { value: '3', label: 'Gestor' },
      { value: '2', label: 'Operador' },
      { value: '1', label: 'Consulta' }
    ],
    state.viewAs || ''
  );
  viewSelect.addEventListener('change', () => setViewAs(viewSelect.value ? Number(viewSelect.value) : null));

  const connOut = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const sessionBox = h('div', {}, h('p', { class: 'muted small' }, 'Carregando…'));
  const cacheBox = h('div', {}, h('p', { class: 'muted small' }, 'Carregando…'));

  const info = {
    'Versão do sistema': APP_VERSION,
    'Firebase (SDK)': SDK_VERSION,
    Ambiente: environment(),
    Navegador: browserName(),
    'Sistema operacional': /Windows/.test(navigator.userAgent)
      ? 'Windows'
      : /Android/.test(navigator.userAgent)
        ? 'Android'
        : /iPhone|iPad/.test(navigator.userAgent)
          ? 'iOS'
          : /Mac/.test(navigator.userAgent)
            ? 'macOS'
            : /Linux/.test(navigator.userAgent)
              ? 'Linux'
              : 'Outro',
    Internet: navigator.onLine ? 'Conectado' : 'Sem conexão',
    Tela: `${window.innerWidth} × ${window.innerHeight}`,
    'Produtos carregados': fmtNum(state.products.length),
    'Movimentações carregadas': fmtNum(state.movements.length),
    'Modo manutenção': state.config?.maintenance ? 'Ligado' : 'Desligado',
    Animações: (() => {
      const a = window.inventarioAnimacao;
      if (!a) return '—';
      const choice = { auto: 'Auto', sempre: 'Sempre', nunca: 'Nunca' }[a.get()] || a.get();
      return `${a.on() ? 'Ligadas' : 'Desligadas'} (escolha: ${choice}; o aparelho ${a.systemReduces() ? 'pede menos movimento' : 'não pede menos movimento'})`;
    })()
  };

  // Sessão (token do Firebase)
  (async () => {
    const user = state.fb.auth.currentUser;
    try {
      const token = await user.getIdTokenResult();
      const rows = [
        ['UID', user.uid],
        ['E-mail', user.email],
        ['E-mail confirmado', user.emailVerified ? 'Sim' : 'Não'],
        [
          'Formas de login',
          user.providerData
            .map((p) =>
              p.providerId === 'password' ? 'usuário e senha' : p.providerId === 'google.com' ? 'Google' : p.providerId
            )
            .join(', ')
        ],
        ['Nível real', `${ROLES.dev.label} (5)`],
        ['Usuário', state.profile?.username],
        ['Login feito em', fmtDateTime(new Date(token.authTime))],
        ['Token expira em', fmtDateTime(new Date(token.expirationTime))]
      ];
      info._session = Object.fromEntries(rows);
      clear(sessionBox, kv(rows));
    } catch {
      clear(sessionBox, h('p', { class: 'form-error' }, 'Não foi possível ler a sessão.'));
    }
  })();

  // Cache do app instalado
  (async () => {
    try {
      const keys = 'caches' in window ? await caches.keys() : [];
      const sw = navigator.serviceWorker?.controller ? 'Ativo' : 'Não ativo';
      clear(
        cacheBox,
        kv([
          ['Service worker', sw],
          ['Caches', keys.join(', ') || 'nenhum']
        ])
      );
    } catch {
      clear(cacheBox, h('p', { class: 'muted small' }, 'Indisponível neste navegador.'));
    }
  })();

  const testConn = async (e) => {
    const { F, db } = state.fb;
    const btn = e.currentTarget;
    btn.disabled = true;
    connOut.textContent = 'Testando…';
    const times = [];
    try {
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        await (F.getDocFromServer || F.getDoc)(F.doc(db, 'config', 'app'));
        times.push(Math.round(performance.now() - t0));
      }
      const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      connOut.textContent = `Média de ${avg} ms (${times.join(' / ')} ms). ${avg < 300 ? 'Ótimo.' : avg < 800 ? 'Normal.' : 'Lento: verifique a internet.'}`;
      info['Tempo de resposta'] = `${avg} ms`;
    } catch (error) {
      connOut.textContent = `Falhou: ${error.code || error.message}`;
    } finally {
      btn.disabled = false;
    }
  };

  const copyAll = async () => {
    const text = JSON.stringify(
      { ...info, geradoEm: new Date().toISOString(), userAgent: navigator.userAgent },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(text);
      toast('Diagnóstico copiado.', 'success');
    } catch {
      toast('Não foi possível copiar.', 'error');
    }
  };

  const clearCache = async () => {
    const ok = await confirmDialog({
      title: 'Limpar cache do app',
      message:
        'Apaga os arquivos guardados do sistema neste computador e recarrega a página. Os dados do estoque não são afetados.',
      confirmLabel: 'Limpar e recarregar'
    });
    if (!ok) return;
    try {
      for (const reg of (await navigator.serviceWorker?.getRegistrations?.()) || []) await reg.unregister();
      for (const key of 'caches' in window ? await caches.keys() : []) await caches.delete(key);
    } finally {
      location.reload();
    }
  };

  return h(
    'div',
    { class: 'dev-grid' },
    devCard('Ver como', field('Ver o sistema como', viewSelect)),
    devCard('Sistema', kv(Object.entries(info))),
    devCard('Sessão', sessionBox),
    devCard(
      'Conexão com o banco',
      connOut,
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: testConn }, 'Testar conexão')
    ),
    devCard(
      'Cache do app',
      cacheBox,
      h(
        'div',
        { class: 'row-gap' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: clearCache }, 'Limpar cache e recarregar'),
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: copyAll }, 'Copiar diagnóstico')
      )
    )
  );
}
