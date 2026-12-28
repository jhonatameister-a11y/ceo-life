# Maestric Life

Painel pessoal de disciplina: checklists diários, semanais, mensais e anuais de hábitos, metas e tarefas, com gráficos do que foi feito e do que não foi. Cada pessoa entra com e-mail e senha e vê os mesmos hábitos em todos os aparelhos.

## Estrutura

- `public/index.html`: o app inteiro, sem etapa de build.
- `public/intro.js`: a animação de abertura, que toca depois do login.
- `api/session.js`: cadastro, login e saída.
- `api/data.js`: leitura e gravação dos hábitos da conta.
- `lib/`: banco de dados, senhas, sessões e regras dos pedidos.

## Publicar na Vercel

O projeto precisa de um banco Postgres com a variável `DATABASE_URL`. O Neon, criado na aba Storage do projeto, já configura essa variável. As tabelas são criadas sozinhas no primeiro acesso.

## Rodar e testar

```bash
npm install
export DATABASE_URL=postgres://usuario:senha@localhost:5432/banco
node test/server.js   # abre em http://localhost:3000
npm test
```

Ainda não há recuperação de senha por e-mail.
