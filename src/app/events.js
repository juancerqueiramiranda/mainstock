import { initMoreMenus } from '../components/moreMenu.js';
import { ORG_NAME } from '../config.js';
import { bindAccountEvents } from '../features/account/accountEvents.js';
import { bindAuthEvents } from '../features/auth/authEvents.js';
import { bindAddressBar, bindNavigation } from './navigationEvents.js';
import { bindPreferences } from './preferences.js';
import { bindSectionEvents } from './sectionEvents.js';

export function bindStaticUi() {
  document.title = `${ORG_NAME} · Controle de estoque`;
  bindAuthEvents();
  bindAccountEvents();
  bindNavigation();
  bindPreferences();
  bindAddressBar();
  initMoreMenus();
  bindSectionEvents();
}
