import { $ } from '../../components/dom.js';
import { checkEmailChange, openEmailChange } from './emailChange.js';
import { onChangePassword, onForgotInside } from './password.js';
import { onSaveProfile } from './profile.js';

export function bindAccountEvents() {
  $('#pw-forgot').addEventListener('click', onForgotInside);
  $('#email-change').addEventListener('click', () => openEmailChange());
  // Voltou para o sistema depois de clicar no link (talvez no celular): confere se a troca já valeu
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkEmailChange();
  });
  $('#form-profile').addEventListener('submit', onSaveProfile);
  $('#form-password').addEventListener('submit', onChangePassword);
}
