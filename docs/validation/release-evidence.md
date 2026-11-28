# Evidências de liberação — 28/11/2026

**Estado: bloqueado para produção e coleta de dados reais.** PR em rascunho: [feature → dev](https://github.com/raulmaciel/mvp-language-learning/pull/1). Este registro distingue testes executados, simulações e aprovações externas pendentes.

## Execução técnica local

No ambiente local com PostgreSQL, Mailpit e Moto ativos, `npm run typecheck`, `npm run lint`, `npm run test:unit` (9 testes), `npm run test:integration` (16), `npm run test:security` (24) e `npm run test:e2e` (9) passaram em 28/11/2026. O teste de integração concluiu e persistiu 16 atividades na matriz 4 × 4; o teste unitário percorreu 192 configurações de nível, duração e capacidades para SC-002. `npm run perf:local` executou duas amostras de 50 sessões em 27/11; resultados em [performance.md](performance.md).

`npm run privacy:restore-drill` executou um backup **sintético local**, anterior às exclusões, em bancos temporários distintos do banco da aplicação. Registrou cinco marcadores em um bucket temporário separado no Moto; restaurou duas contas e quatro recursos; uma contagem independente incorreta (6 em vez de 5) impediu a remoção; a contagem correta reaplicou uma exclusão de conta e quatro de recursos. Antes do replay: 2 contas e 1 sessão/material/item/texto; depois: 1 conta e zero dos quatro recursos. Último identificador: `synthetic-86c09a2337`. O script limpou bancos, dump e bucket temporários. Essa evidência **não substitui** um backup operacional com RPO/RTO e autorização de reabertura.

| Critério | Evidência atual | Estado |
|---|---|---|
| SC-001, primeiro estudo com 20 participantes | E2E técnico da jornada; sem pesquisa moderada | Pendente |
| SC-002, adequação de sugestões | Todas as sugestões produzidas em 192 configurações sintéticas respeitaram tempo (5/10/20 min), nível e capacidades. Falta avaliação independente com catálogo real e interesses representativos | Parcial |
| SC-003, item e primeira revisão com os mesmos 20 participantes | E2E técnico de conteúdo e revisão; sem pesquisa moderada | Pendente |
| SC-004, quatro habilidades nos quatro níveis | Integração concluiu e persistiu 16 sessões (4 habilidades × 4 níveis) com materiais fictícios de até 5 min; E2E de UI, inclusive repetição de áudio e microfone negado, ainda cobre apenas um nível. Catálogo real não aprovado | Parcial |
| SC-005, continuidade sem IA | E2E de escrita com falha de IA e testes de limite/falha; não foi executada a matriz completa de tarefas essenciais com IA indisponível | Parcial |
| SC-006, painel igual ao histórico | Integração verificou correção de tempo, sessão interrompida e sessão próxima da virada do dia no fuso do perfil: 285 s no painel e 285 s no histórico, com duas concluídas e uma interrompida. E2E cobre painel móvel; faltam demais cenários de aceitação | Parcial |
| SC-007, avaliação de adequação por 20 participantes | Sem pesquisa moderada | Pendente |
| Exclusão após backup anterior | Ensaio sintético local executou backup/restore em bancos temporários e replay dos cinco escopos; falta backup operacional isolado, RPO/RTO e aprovação de reabertura | Parcial |
| CI e build de produção | [Execução 46132571205](https://github.com/raulmaciel/mvp-language-learning/actions/runs/46132571205) aprovada: migração, tipos, lint, testes unitários, integração, segurança, build, auditoria crítica, Gitleaks e 9 E2E | Aprovado no commit `13f1f8c`; novo código ainda requer CI |

## Gates externos e operacionais

- Inventário e bases propostas em [privacy-inventory.md](../privacy-inventory.md): aguardam revisão jurídica, aviso e aprovação de fornecedores/prazos.
- Catálogo em [catalog-rights.md](../catalog-rights.md): somente fixtures fictícias; faltam obras reais e evidência individual de direitos.
- IA em [ai-cost.md](ai-cost.md): desativada; faltam custo real das duas funções, alerta testado e aprovação operacional.
- Restauração: o ensaio sintético local passou. Repetir `scripts/restore-verification.ps1` em ambiente operacional isolado a partir de backup anterior a exclusões de cada escopo, registrar ID, contagens, RPO/RTO e resultado; falha impede reabertura.
- Pesquisa: recrutar pelo menos 20 participantes novos do público alvo; registrar consentimentos aplicáveis, tempos, sucesso de item/revisão, notas e falhas sem indução. Nenhuma amostra foi coletada.

Não mesclar em `main` nem abrir produção enquanto esses itens e os gates de `security.md` estiverem pendentes.
