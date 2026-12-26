import { state } from '../../lib/state.js';
import { TI_SECTOR } from '../auth/accounts.js';

// Quem atende os chamados: Dev, administradores e quem é da TI já liberado.
// Mantenha igual a isSupport() no firestore.rules.
export const isSupport = () => state.realLevel >= 4 || (state.realLevel >= 1 && state.profile?.sector === TI_SECTOR);

export const TICKET_TYPES = {
  conta: 'Problema com a conta',
  bug: 'Algo não funciona',
  duvida: 'Dúvida ou pedido',
  sugestao: 'Sugestão',
  outro: 'Outro'
};

export const TICKET_STATUS = { aberto: 'Aberto', andamento: 'Em andamento', resolvido: 'Resolvido' };

export const SECTION_NAMES = {
  painel: 'Painel',
  produtos: 'Produtos',
  movimentos: 'Movimentações',
  emprestimos: 'Empréstimos',
  relatorio: 'Relatório do mês',
  cadastros: 'Grupos e setores',
  usuarios: 'Usuários',
  historico: 'Histórico',
  perfil: 'Minha conta',
  dev: 'Dev',
  chamados: 'Chamados'
};

export const unreadFor = (t) => (isSupport() && t.by !== state.user?.uid ? t.unreadForSupport : t.unreadForUser);
