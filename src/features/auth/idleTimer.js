import { IDLE_MINUTES } from '../../config.js';
import { state } from '../../lib/state.js';
import { signOutNow } from './session.js';

export let idleTimer = null;

export function startIdleTimer() {
  if (!IDLE_MINUTES) return; // desligado em js/config.js
  const reset = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(
      () => {
        if (state.user) signOutNow(`Você saiu automaticamente depois de ${IDLE_MINUTES} minutos sem uso.`);
      },
      IDLE_MINUTES * 60 * 1000
    );
  };
  if (!startIdleTimer.bound) {
    for (const evt of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
      window.addEventListener(evt, reset, { passive: true });
    startIdleTimer.bound = true;
  }
  reset();
}
