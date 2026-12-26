export const ROLES = {
  dev: { label: 'Desenvolvedor', level: 5, desc: 'Ferramentas de desenvolvimento. Só o desenvolvedor do sistema.' },
  admin: {
    label: 'Administrador',
    level: 4,
    desc: 'Pode tudo: libera pessoas, muda os níveis de acesso, vê o histórico e atende os chamados.'
  },
  gestor: {
    label: 'Gestor',
    level: 3,
    desc: 'Tudo do operador, mais grupos e setores, contagem de estoque, relatório do mês e exclusões.'
  },
  operador: {
    label: 'Operador',
    level: 2,
    desc: 'Cadastra e edita produtos, registra entradas, saídas e empréstimos.'
  },
  leitor: {
    label: 'Consulta',
    level: 1,
    desc: 'Só consulta o estoque, as movimentações e os empréstimos. Não altera nada.'
  },
  pendente: { label: 'Aguardando liberação', level: 0, desc: 'Conta nova. Não vê nada até um administrador liberar.' }
};

// O que cada nível pode fazer, do jeito que aparece em "Minha conta"
export const ROLE_CAN = {
  leitor: [
    'Ver o Painel, os produtos e quanto tem de cada um',
    'Ver as movimentações e os empréstimos',
    'Exportar planilhas'
  ],
  operador: [
    'Tudo do nível Consulta',
    'Cadastrar e editar produtos',
    'Registrar entradas e saídas',
    'Registrar empréstimos e devoluções'
  ],
  gestor: [
    'Tudo do nível Operador',
    'Criar e organizar grupos e setores',
    'Fazer a contagem de estoque',
    'Ver o relatório do mês',
    'Excluir produtos'
  ],
  admin: [
    'Tudo do nível Gestor',
    'Liberar pessoas novas e escolher o nível de cada uma',
    'Desativar, resetar e excluir contas',
    'Mudar o setor das pessoas',
    'Ver o histórico de alterações',
    'Responder e resolver os chamados'
  ],
  dev: ['Tudo do nível Administrador', 'Ferramentas Dev, erros e manutenção'],
  pendente: []
};
