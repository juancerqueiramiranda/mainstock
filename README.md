<p align="center">
  <img src="assets/logo.svg" width="96" alt="Logo do Mainstock: uma caixa com a letra M">
</p>

<h1 align="center">Mainstock</h1>

<p align="center">Controle de estoque para empresas, em tempo real, no navegador e no Windows.</p>

<p align="center">
  <a href="https://juancerqueiramiranda.github.io/mainstock/">Abrir o sistema</a> |
  <a href="https://github.com/juancerqueiramiranda/mainstock/releases/latest">Baixar para Windows</a>
</p>

![Saída de um produto sendo registrada e o painel avisando que ele precisa de reposição](.github/demonstracao.gif)

## Sobre

O Mainstock substitui a planilha de estoque. Mostra o que a empresa tem, onde está guardado, quem retirou e o que precisa ser comprado. Quando alguém registra uma movimentação, a quantidade muda na hora para todos que estão com o sistema aberto.

## Funcionalidades

- **Produtos** com código, grupo, setor, local, estoque mínimo e validade
- **Entradas e saídas**, com bloqueio de retirada maior que o estoque
- **Avisos** de estoque baixo, produto em falta e validade próxima
- **Empréstimos** de equipamentos, com prazo e destaque para os atrasados
- **Contagem de estoque** para corrigir diferenças
- **Relatório do mês** e exportação para planilha
- **Chamados** para pedir ajuda dentro do próprio sistema
- **Tema claro e escuro**, com telas adaptadas para o celular

## Níveis de acesso

| Nível | O que pode fazer |
| --- | --- |
| Consulta | Ver o estoque e as movimentações |
| Operador | Cadastrar produtos e registrar entradas e saídas |
| Gestor | Organizar grupos e setores, fazer contagens e excluir produtos |
| Administrador | Liberar contas, definir níveis e ver o histórico de alterações |

Toda conta nova espera a liberação de um administrador.

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| Telas | HTML, CSS e JavaScript, sem framework |
| Login e banco de dados | Firebase Authentication e Cloud Firestore |
| Programa de Windows | Tauri (Rust) |
| Publicação | GitHub Pages e GitHub Actions |

## Segurança

As permissões são conferidas no servidor, pelas regras do Firestore, e não só na tela. Cada mudança de quantidade precisa vir com um registro de movimentação, que os usuários não podem editar nem apagar.

## Estrutura

```
index.html         telas do sistema
css/               visual
src/app/           abertura, navegação e eventos
src/features/      um assunto por pasta: produtos, empréstimos, chamados
src/components/    peças de tela usadas em mais de um assunto
src/lib/           datas, formatação, estado e conexão com o Firebase
firestore.rules    permissões e validação dos dados
desktop/           programa de Windows
```

## Autor

Desenvolvido por [Juan Pablo Cerqueira Miranda](https://www.linkedin.com/in/juan-pablo-cerqueira-miranda).
