# Maestric Life

Painel pessoal de disciplina: checklists diários, semanais, mensais e anuais de hábitos, metas e tarefas, com gráficos do que foi feito e do que não foi.

O app inteiro está em `index.html`, sem etapa de build. Para usar, abra o arquivo no navegador ou publique a pasta em qualquer hospedagem de site estático.

## Onde os dados ficam

- **Aberto no Claude:** no banco de dados do artifact, na conta de quem está logado, em todos os aparelhos.
- **Aberto como site:** no `localStorage` do navegador (chave `maestric-life-v1`). Os dados não passam de um aparelho para outro e somem se os dados do navegador forem apagados.
