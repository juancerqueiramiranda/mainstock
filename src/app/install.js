import { $$, h } from '../components/dom.js';
import { closeModal, openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { isDesktopApp } from '../features/auth/googleLogin.js';
import { isMobileDevice } from '../lib/device.js';

let installPrompt = null;

const EXE_URL = 'https://github.com/juancerqueiramiranda/mainstock/releases/latest/download/Mainstock-Setup.exe';
const isWindows = () => /Windows/i.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

export function initInstall() {
  // No celular e no tablet não tem download: o botão "Baixar o App" some.
  if (isStandalone() || isDesktopApp() || isMobileDevice())
    for (const btn of $$('[data-install]')) btn.classList.add('hidden');
  if (isWindows())
    for (const sub of $$('[data-install] .app-download-text > span')) sub.textContent = 'Programa para Windows';

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (isMobileDevice()) return; // no celular não oferece instalar
    installPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    for (const btn of $$('[data-install]')) btn.classList.add('hidden');
    toast('App instalado. Ele aparece no menu Iniciar e na área de trabalho.', 'success');
  });
  for (const btn of $$('[data-install]')) {
    btn.addEventListener('click', async () => {
      if (isMobileDevice()) return;
      if (isWindows()) {
        downloadWindowsApp();
        return;
      }
      if (installPrompt) {
        installPrompt.prompt();
        await installPrompt.userChoice;
        installPrompt = null;
        return;
      }
      showInstallHelp();
    });
  }
}

// No Windows: baixa o instalador (.exe) e explica o aviso do Windows na primeira vez.
function downloadWindowsApp() {
  const link = h('a', { href: EXE_URL, download: 'Mainstock-Setup.exe' });
  document.body.append(link);
  link.click();
  link.remove();
  openModal({
    title: 'Baixando o programa',
    body: h(
      'div',
      { class: 'install-help' },
      h('img', { src: 'assets/icon-192.png', alt: '', width: 72, height: 72 }),
      h(
        'ol',
        {},
        h('li', {}, 'Abra o arquivo ', h('strong', {}, 'Mainstock-Setup.exe'), ' que foi baixado.'),
        h(
          'li',
          {},
          'Se aparecer "O Windows protegeu o computador", clique em ',
          h('strong', {}, 'Mais informações'),
          ' e depois em ',
          h('strong', {}, 'Executar assim mesmo'),
          '. Isso só acontece na primeira vez.'
        ),
        h('li', {}, 'Siga a instalação. O programa ganha um ícone na área de trabalho e no menu Iniciar.')
      ),
      h(
        'p',
        { class: 'muted small' },
        'Não precisa de permissão de administrador. As atualizações do sistema chegam sozinhas no programa.'
      ),
      h('p', { class: 'small' }, 'O download não começou? ', h('a', { href: EXE_URL }, 'Clique aqui para baixar.'))
    ),
    actions: [h('button', { type: 'button', class: 'btn btn-primary', onclick: closeModal }, 'Entendi')]
  });
}

// Quando o navegador não oferece a instalação direta, mostra como fazer.
// (Só no computador: no celular o botão nem aparece.)
function showInstallHelp() {
  const steps = [
    'Abra este site no Chrome ou no Edge.',
    'Clique no ícone de instalar no fim da barra de endereço (um monitor com uma seta).',
    'Confirme em "Instalar". O app vai para o menu Iniciar e para a área de trabalho.'
  ];
  openModal({
    title: 'Baixar o App',
    body: h(
      'div',
      { class: 'install-help' },
      h('img', { src: 'assets/icon-192.png', alt: '', width: 72, height: 72 }),
      h(
        'ol',
        {},
        steps.map((step) => h('li', {}, step))
      ),
      h('p', { class: 'muted small' }, 'Não precisa de permissão de administrador. As atualizações chegam sozinhas.')
    ),
    actions: [h('button', { type: 'button', class: 'btn btn-primary', onclick: closeModal }, 'Entendi')]
  });
}

export function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}
