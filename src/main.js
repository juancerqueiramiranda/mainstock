import { boot, showError, watchBoot } from './app/boot.js';
import { bindStaticUi } from './app/events.js';
import { initInstall, registerServiceWorker } from './app/install.js';
import { showView } from './app/views.js';
import { initCustomSelects } from './components/customSelect.js';
import { initModal } from './components/modal.js';
import { initDev } from './features/dev/devPanel.js';
import { isMobileDevice } from './lib/device.js';
import { isConfigured } from './lib/firebase.js';

if (isMobileDevice()) document.documentElement.classList.add('is-mobile');
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  document.documentElement.classList.add('is-ios');

// Impede que o sistema seja aberto dentro de outro site (clickjacking).
if (window.top !== window.self) {
  try {
    window.top.location = window.self.location.href;
  } catch {
    document.documentElement.hidden = true;
  }
}

initModal();
initCustomSelects();
bindStaticUi();
initInstall();
registerServiceWorker();
initDev();

if (!isConfigured) {
  showView('setup');
} else {
  watchBoot();
  boot().catch((error) => showError(error, 'SDK'));
}
