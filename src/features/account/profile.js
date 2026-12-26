import { busy } from '../../components/busy.js';
import { $ } from '../../components/dom.js';
import { toast } from '../../components/toast.js';
import { reportError } from '../../lib/errorLog.js';
import { state } from '../../lib/state.js';

export async function onSaveProfile(event) {
  event.preventDefault();
  const name = $('#profile-name').value.trim().slice(0, 80);
  const sector = $('#profile-sector').value;
  if (!name) {
    toast('Digite seu nome.', 'error');
    return;
  }
  if (!sector) {
    toast('Escolha o seu setor.', 'error');
    return;
  }
  const { F, A, db } = state.fb;
  await busy(event.submitter, async () => {
    try {
      await F.updateDoc(F.doc(db, 'users', state.user.uid), { name, sector, updatedAt: F.serverTimestamp() });
      await A.updateProfile(state.user, { displayName: name });
      toast('Dados salvos.', 'success');
    } catch (error) {
      reportError(error);
    }
  });
}
