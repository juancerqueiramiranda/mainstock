import { $$ } from '../components/dom.js';
import { bootTimer, watchBoot } from './boot.js';

// Endereço (o que vem depois do # na barra) de cada tela fora do sistema
const VIEW_HASH = {
  verify: 'confirmar-email',
  username: 'escolher-usuario',
  password: 'criar-senha',
  maintenance: 'manutencao',
  error: 'erro',
  pending: 'aguardando-liberacao',
  setup: 'configuracao'
};

export const PANEL_HASH = { login: 'entrar', register: 'criar-conta', forgot: 'recuperar-senha' };
export const panelFromHash = (hash) => Object.keys(PANEL_HASH).find((k) => PANEL_HASH[k] === hash);
export const isScreenHash = (hash) => Boolean(panelFromHash(hash)) || Object.values(VIEW_HASH).includes(hash);

export function setHash(hash) {
  if (hash && location.hash !== `#${hash}`) history.replaceState(null, '', `#${hash}`);
}

// Nome da tela na aba do navegador, ex.: "Produtos · Mainstock"
const VIEW_TITLES = {
  verify: 'Confirmar e-mail',
  username: 'Escolher usuário',
  password: 'Criar senha',
  maintenance: 'Em manutenção',
  error: 'Erro',
  pending: 'Aguardando liberação',
  setup: 'Configuração'
};

export const PANEL_TITLES = { login: 'Entrar', register: 'Criar conta', forgot: 'Recuperar senha' };

export function setTitle(name) {
  document.title = name ? `${name} · Mainstock` : 'Mainstock · Controle de estoque';
}

export function showView(name) {
  for (const view of $$('.view')) view.classList.toggle('hidden', view.id !== `view-${name}`);
  document.body.dataset.view = name;
  if (name === 'auth') {
    const visible = $$('.auth-panel').find((el) => !el.classList.contains('hidden'));
    const panel = visible?.id.replace('panel-', '') || 'login';
    setHash(PANEL_HASH[panel] || 'entrar');
    setTitle(PANEL_TITLES[panel] || 'Entrar');
  } else if (VIEW_HASH[name]) {
    setHash(VIEW_HASH[name]);
    setTitle(VIEW_TITLES[name]);
  }
  if (name === 'boot') watchBoot();
  else clearTimeout(bootTimer);
}
