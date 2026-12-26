import { state } from './state.js';

const nameOf = (list, id) => list.find((item) => item.id === id)?.name || '';
export const catName = (id) => nameOf(state.categories, id);
export const groupName = (id) => nameOf(state.groups, id);
export const myName = () =>
  (state.profile?.name || state.user?.displayName || state.user?.email || 'Usuário').slice(0, 80);
