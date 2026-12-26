import { renderAudit } from '../features/audit/auditList.js';
import { idleTimer } from '../features/auth/idleTimer.js';
import { renderDashboard } from '../features/dashboard/dashboard.js';
import { onDevErrors } from '../features/dev/devPanel.js';
import { renderLoans } from '../features/loans/loanList.js';
import { renderTickets } from '../features/tickets/ticketList.js';
import { isSupport } from '../features/tickets/ticketRules.js';
import { renderPendingBadge, renderUsers } from '../features/users/userList.js';
import { reportError } from '../lib/errorLog.js';
import { toDate } from '../lib/format.js';
import { state } from '../lib/state.js';
import { renderAll } from './navigation.js';

export function startDataListeners() {
  const { F, db } = state.fb;
  const listen = (q, target, after) => {
    state.listeners.push(
      F.onSnapshot(
        q,
        (snap) => {
          state[target] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          after();
        },
        (error) => reportError(error, `leitura de ${target}`)
      )
    );
  };
  listen(F.query(F.collection(db, 'products'), F.orderBy('name')), 'products', renderAll);
  listen(F.query(F.collection(db, 'categories'), F.orderBy('name')), 'categories', renderAll);
  listen(F.query(F.collection(db, 'groups'), F.orderBy('name')), 'groups', renderAll);
  listen(F.query(F.collection(db, 'movements'), F.orderBy('at', 'desc'), F.limit(300)), 'movements', renderAll);
  // Empréstimos: se as regras novas do banco ainda não foram publicadas, a leitura é recusada;
  // nesse caso a aba avisa em vez de mostrar erro para todo mundo.
  state.loansBlocked = false;
  state.listeners.push(
    F.onSnapshot(
      F.query(F.collection(db, 'loans'), F.orderBy('at', 'desc'), F.limit(500)),
      (snap) => {
        state.loansBlocked = false;
        state.loans = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderLoans();
        renderDashboard();
      },
      (error) => {
        if (error?.code === 'permission-denied') {
          state.loansBlocked = true;
          state.loans = [];
          renderLoans();
          return;
        }
        reportError(error, 'leitura de loans');
      }
    )
  );
  // Chamados: o suporte vê todos; cada pessoa, só os seus
  state.listeners.push(
    F.onSnapshot(
      isSupport()
        ? F.query(F.collection(db, 'tickets'), F.orderBy('updatedAt', 'desc'), F.limit(300))
        : F.query(F.collection(db, 'tickets'), F.where('by', '==', state.user.uid)),
      (snap) => {
        state.tickets = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (toDate(b.updatedAt)?.getTime() || 0) - (toDate(a.updatedAt)?.getTime() || 0));
        renderTickets();
      },
      (error) => {
        if (error?.code !== 'permission-denied') reportError(error, 'leitura de chamados');
        state.ticketsBlocked = true;
        renderTickets();
      }
    )
  );
  if (state.realLevel >= 4) {
    listen(F.query(F.collection(db, 'users'), F.orderBy('createdAt', 'desc')), 'users', () => {
      renderUsers();
      renderPendingBadge();
    });
    state.listeners.push(
      F.onSnapshot(
        F.collection(db, 'resets'),
        (snap) => {
          state.resets = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          renderUsers();
        },
        (error) => {
          if (error?.code !== 'permission-denied') reportError(error, 'leitura de perfis resetados');
        }
      )
    );
    listen(F.query(F.collection(db, 'audit'), F.orderBy('at', 'desc'), F.limit(300)), 'audit', renderAudit);
  }
  if (state.realLevel >= 5) {
    listen(F.query(F.collection(db, 'errors'), F.orderBy('at', 'desc'), F.limit(500)), 'errors', () => onDevErrors());
  }
}

export function stopDataListeners() {
  for (const unsub of state.listeners) unsub();
  state.listeners = [];
  for (const key of ['movements', 'audit']) {
    if (state.dayUnsub[key]) state.dayUnsub[key]();
    state.dayUnsub[key] = null;
    state.day[key] = null;
  }
  Object.assign(state, {
    products: [],
    categories: [],
    groups: [],
    movements: [],
    users: [],
    resets: [],
    audit: [],
    errors: [],
    loans: [],
    tickets: [],
    quick: null
  });
  state.report = { month: null, items: null, loading: false, key: '' };
}

export function stopListeners() {
  stopDataListeners();
  if (state.profileUnsub) state.profileUnsub();
  state.profileUnsub = null;
  clearTimeout(idleTimer);
}
