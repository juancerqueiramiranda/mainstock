export const state = {
  fb: null,
  user: null,
  profile: null,
  level: 0,
  section: 'painel',
  products: [],
  categories: [],
  groups: [],
  movements: [],
  users: [],
  resets: [], // perfis resetados esperando a pessoa refazer o cadastro (só admin vê)
  audit: [],
  loans: [],
  tickets: [],
  ticketFilter: 'pendentes',
  ticketDay: '', // 'AAAA-MM-DD': mostra só os chamados abertos nesse dia
  prevSection: '', // tela em que a pessoa estava antes de abrir Chamados
  stockFilter: '', // atalho da busca: '', 'falta', 'baixo', 'cheio', 'validade'
  panelFilter: '', // caixa marcada no Painel: '', 'todos', 'cheio', 'baixo', 'falta'
  loanFilter: 'aberto',
  quick: null, // entrada/saída rápida aberta no celular: { id, type, qty }
  report: { month: null, items: null, loading: false, key: '' },
  listeners: [],
  realLevel: 0, // nível de verdade (o servidor usa este)
  viewAs: null, // Dev vendo a tela como outro nível (só visual)
  config: null, // config/app: aviso, manutenção, atualização
  reloadToken: undefined,
  errors: [],
  day: { movements: null, audit: null }, // { date: 'AAAA-MM-DD', items: [] } quando um dia está escolhido
  dayUnsub: { movements: null, audit: null },
  profileUnsub: null,
  verifyTimer: null
};
