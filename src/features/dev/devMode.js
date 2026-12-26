import { renderBanners, scheduleReload } from '../../app/banners.js';
import { renderAll, showSection } from '../../app/navigation.js';
import { renderShell } from '../../app/shell.js';
import { toast } from '../../components/toast.js';
import { ROLES } from '../../lib/roles.js';
import { state } from '../../lib/state.js';
import { renderAudit } from '../audit/auditList.js';
import { applyProfile } from '../auth/session.js';
import { renderUsers } from '../users/userList.js';
import { onDevConfig } from './devPanel.js';

export function setViewAs(level) {
  if (state.realLevel < 5) return;
  state.viewAs = level || null;
  state.level = state.viewAs || state.realLevel;
  renderShell();
  renderAll();
  renderUsers();
  renderAudit();
  renderBanners();
  showSection(level ? 'painel' : 'dev');
  toast(
    level ? `Vendo como ${Object.values(ROLES).find((r) => r.level === level)?.label}.` : 'De volta ao modo Dev.',
    'success'
  );
}

export function listenConfig() {
  const { F, db } = state.fb;
  F.onSnapshot(
    F.doc(db, 'config', 'app'),
    (snap) => {
      const before = state.config;
      state.config = snap.exists() ? snap.data() : {};
      // Atualização forçada: o primeiro valor visto é a referência; se mudar depois, recarrega.
      const token = state.config.reloadToken || '';
      if (state.reloadToken === undefined) state.reloadToken = token;
      else if (token && token !== state.reloadToken) {
        state.reloadToken = token;
        scheduleReload();
      }
      renderBanners();
      onDevConfig();
      // Manutenção ligou/desligou: reavalia a tela de quem está logado
      if (
        before &&
        Boolean(before.maintenance) !== Boolean(state.config.maintenance) &&
        state.profile &&
        state.user?.emailVerified
      ) {
        applyProfile(state.profile);
      }
    },
    () => {
      state.config = state.config || {};
    }
  );
}
