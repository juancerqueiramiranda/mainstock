import { daysUntil } from '../products/expiry.js';

export function loanState(l) {
  if (l.status === 'devolvido') return 'devolvido';
  const days = daysUntil(l.dueDate);
  if (days < 0) return 'atrasado';
  if (days === 0) return 'hoje';
  return 'aberto';
}
