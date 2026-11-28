# Evidências de liberação — 27/11/2026

**Estado: bloqueado para produção e coleta de dados reais.** PR em rascunho: [feature → dev](https://github.com/raulmaciel/mvp-language-learning/pull/1). Este registro distingue testes executados, simulações e aprovações externas pendentes.

## Execução técnica local

No ambiente local com PostgreSQL, Mailpit e Moto ativos, foram executados `npm run db:migrate`, `npm run typecheck`, `npm run lint`, `npm run test:unit` (8 testes), `npm run test:integration` (14), `npm run test:security` (24) e `npm run test:e2e` (9). Todos passaram em 27/11/2026. `npm run perf:local` executou duas amostras de 50 sessões simultâneas; resultados em [performance.md](performance.md). O script de restauração foi carregado pela CLI, mas **não foi executado contra um backup restaurado isolado**.

| Critério | Evidência atual | Estado |
|---|---|---|
| SC-001, primeiro estudo com 20 participantes | E2E técnico da jornada; sem pesquisa moderada | Pendente |
| SC-002, adequação de sugestões | Testes unitários cobrem durações de 5, 10 e 20 min e restrições de capacidades; não há amostra de aceitação independente | Parcial |
| SC-003, item e primeira revisão com os mesmos 20 participantes | E2E técnico de conteúdo e revisão; sem pesquisa moderada | Pendente |
| SC-004, quatro habilidades nos quatro níveis | Fixtures por nível e teste de compatibilidade; E2E de habilidades em um nível, sem execução completa 4 × 4 | Parcial |
| SC-005, continuidade sem IA | E2E de escrita com falha de IA e testes de limite/falha; não foi executada a matriz completa de tarefas essenciais com IA indisponível | Parcial |
| SC-006, painel igual ao histórico | Integração de tempo concluído/interrompido e E2E de painel; faltam todos os cenários de aceitação | Parcial |
| SC-007, avaliação de adequação por 20 participantes | Sem pesquisa moderada | Pendente |
| Exclusão após backup anterior | Teste de segurança simula dados restaurados para conta, sessão, material, item e texto, inclusive marcador concluído; falta PITR/backup real isolado | Parcial |
| CI e build de produção | [Execução 46131448896](https://github.com/raulmaciel/mvp-language-learning/actions/runs/46131448896) aprovada: migração, tipos, lint, testes unitários, integração, segurança, build, auditoria crítica, Gitleaks e 9 E2E | Aprovado no commit `e5e5a33` |

## Gates externos e operacionais

- Inventário e bases propostas em [privacy-inventory.md](../privacy-inventory.md): aguardam revisão jurídica, aviso e aprovação de fornecedores/prazos.
- Catálogo em [catalog-rights.md](../catalog-rights.md): somente fixtures fictícias; faltam obras reais e evidência individual de direitos.
- IA em [ai-cost.md](ai-cost.md): desativada; faltam custo real das duas funções, alerta testado e aprovação operacional.
- Restauração: executar `scripts/restore-verification.ps1` em ambiente isolado a partir de backup anterior a exclusões de cada escopo, registrar ID do backup, contagens, RPO/RTO e resultado; falha impede reabertura.
- Pesquisa: recrutar pelo menos 20 participantes novos do público alvo; registrar consentimentos aplicáveis, tempos, sucesso de item/revisão, notas e falhas sem indução. Nenhuma amostra foi coletada.

Não mesclar em `main` nem abrir produção enquanto esses itens e os gates de `security.md` estiverem pendentes.
