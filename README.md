# MVP Language Learning — inglês para autodidatas

Uma aplicação para quem estuda inglês por conta própria e precisa transformar o tempo disponível em prática possível. A pessoa informa interesses, nível e uma janela de 5 a 20 minutos; o app sugere uma atividade que cabe naquele momento. O ciclo continua com conteúdo, vocabulário salvo, revisão, prática das quatro habilidades e acompanhamento do progresso, sem uma sequência obrigatória de lições.

**Estado do projeto:** MVP funcional integrado na branch `dev`, com interface e apoio em português e inglês como idioma-alvo. O ambiente local usa conteúdo fictício e IA desativada. A abertura para dados e obras reais depende das [evidências e aprovações de liberação](docs/validation/release-evidence.md).

## O que a pessoa pode fazer

1. **Definir seu contexto:** informar nível autodeclarado, objetivo, interesses e janelas de estudo. O perfil não pede idioma nativo.
2. **Estudar no tempo que tem:** pedir uma sugestão ao iniciar uma janela ou sessão espontânea. A recomendação considera duração e capacidades declaradas, sem criar agenda antecipada; uma sessão espontânea começa com opções silenciosas. É possível interromper, retomar e registrar apenas o tempo efetivo, sem punição.
3. **Aprender com conteúdo e contexto:** consultar materiais curados quando aprovados ou salvar um link pessoal, registrar leitura/escuta, compreensão e dificuldade, e guardar palavras ou *chunks* (expressões úteis) com o contexto de origem. A mesma expressão reutiliza o item e pode ter contextos diferentes.
4. **Revisar e produzir:** responder cartões de revisão, escrever versões do próprio texto, praticar leitura, escuta e fala por *shadowing*, e consultar o progresso. Itens salvos podem aparecer como sugestões opcionais na escrita e na fala.
5. **Controlar seus dados:** exportar os dados pessoais ou excluir a conta após confirmar a senha. Exclusões seletivas também estão disponíveis para recursos de estudo.

### Funcionalidades implementadas

| Área | Comportamento |
|---|---|
| **Perfil e estudo** | A primeira atividade pode ser uma instrução fixa de escrita ligada ao interesse informado, sem depender de catálogo ou IA. A tentativa dessa jornada fica na página; textos persistentes são criados na área de Escrita. Janelas podem ter sua duração atualizada. |
| **Conteúdo e itens** | `/api/v1/materials` e `/api/v1/lexicon` oferecem consulta autenticada com filtros e paginação. Links pessoais não exigem baixar a obra. Itens e contextos são isolados por conta; repetir o mesmo pedido não duplica o registro. Exclusão seletiva exige marcador externo. |
| **Revisões** | Cartões vencidos entram na fila; revisão manual antes do vencimento não altera a data agendada. Novamente, Difícil, Bom e Fácil usam intervalos determinísticos de 1, 3, 7, 14 ou 30 dias. O histórico mostra as datas anterior e seguinte. |
| **Escrita** | Texto livre ou desafio opcional inicia uma versão. Novos salvamentos preservam as anteriores. Após falha de rede, o rascunho permanece no editor e o pedido pode ser repetido com a mesma chave de idempotência. Itens salvos são sugestões opcionais; exclusão usa o ledger externo. |
| **Leitura e escuta** | Material curado ou link pessoal pode originar sessão com tempo, compreensão, dificuldade e itens salvos com contexto. A leitura oferece perguntas genéricas opcionais se restarem pelo menos dois minutos. |
| **Fala** | *Shadowing* requer áudio publicado para esse uso. A gravação da própria voz é opcional e permanece no dispositivo; negar o microfone não impede concluir a prática. |
| **Ajuda de IA** | Explica vocabulário, chunks e gramática e sugere melhorias em textos, sem editar o original automaticamente. É opcional e começa desativada. Falha ou limite da IA não bloqueia o estudo manual. |
| **Progresso** | Soma o tempo efetivo uma vez por sessão, separa habilidades e apresenta totais diários e semanais no fuso do perfil, atividades concluídas, itens em estudo, revisões pendentes e histórico. Metas semanais podem mudar sem reescrever o histórico. |
| **Privacidade** | Reautenticação gera token de uso único, específico para exportação ou exclusão e válido por cinco minutos. O JSON exportado não inclui senha, tokens de sessão nem de verificação. A conta só é declarada excluída após marcador externo, remoção ativa e confirmação do marcador. |
| **Acessibilidade** | Em telas pequenas, a navegação pode ser percorrida horizontalmente. O primeiro foco do teclado oferece atalho para o conteúdo; materiais de áudio exibem transcrição quando disponível e falhas de registro têm mensagem acessível. |

## Decisões de engenharia

O projeto usa **Next.js, React, TypeScript e PostgreSQL** em um monólito modular: interface e API JSON compartilham o mesmo serviço, enquanto regras de estudo, conteúdo, prática, privacidade e IA ficam em módulos de domínio. As sugestões de atividades são determinísticas; a IA não monta o plano de estudo.

- **Acesso e persistência:** Better Auth cuida da identidade; as rotas pessoais verificam sessão e propriedade do recurso. Drizzle ORM e migrações SQL versionadas persistem os dados. A credencial da aplicação não executa DDL; `db:migrate` usa uma credencial separada, aplica apenas migrações novas e rejeita alterações nas já aplicadas.
- **Conteúdo com direitos revisados:** só o papel `catalog_admin` pode publicar pelo serviço de domínio, com validação de fonte, acesso e evidência de direitos. `src/db/seeds/catalog-fixtures.ts` gera materiais fictícios para testes; URLs `example.com` não fornecem áudio real. Os [32 slots candidatos](docs/catalog-rights.md) e as 160 entradas lexicais reais ainda exigem revisão individual e aprovação.
- **Exclusão resistente a restauração:** marcadores mínimos com HMAC ficam em armazenamento de objetos separado do backup do banco. O Compose usa Moto, um emulador S3 **efêmero** apenas para desenvolvimento: seus marcadores não sobrevivem à recriação do contêiner. Em produção, o bucket precisa ser privado, persistente, criptografado e ter acesso restrito de leitura, listagem e escrita.
- **IA com custo controlado:** `AI_MODE=disabled` é o padrão. Em ambiente aprovado, `AI_API_KEY`, `AI_MODEL` e preços verificados por milhão de tokens habilitam a API Responses com `store: false`. O servidor reserva custo antes da chamada; os limites iniciais são dez pedidos por pessoa/dia e US$ 25/mês no total. Respostas idempotentes ficam no banco por até 30 dias e exigem expurgo; a auditoria não guarda prompts nem textos. Prazos, preços e alertas ainda precisam de aprovação operacional.

## Executar localmente

**Pré-requisitos:** Node.js 24 LTS, npm e Docker com o daemon ativo.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
docker compose up -d db mail ledger
npm run db:migrate
npm run ledger:prepare
npm run dev
```

Revise os valores de desenvolvimento em `.env.local`; o arquivo não deve ser versionado e os exemplos não servem para produção. A aplicação usa `DATABASE_URL`, enquanto a migração usa `DATABASE_MIGRATOR_URL`. O comando `ledger:prepare` cria o bucket local de testes.

Abra **http://localhost:3000**, crie uma conta e confirme o email no **Mailpit em http://127.0.0.1:8025**. Entre, preencha **Perfil** e escolha uma duração em **Estudar** para seguir o primeiro ciclo. O catálogo local contém apenas fixtures fictícias, e os arquivos de áudio nelas não são reais.

## Testes e evidências

```powershell
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run test:security
npm run test:e2e
npm run build
```

Os testes E2E usam Chrome instalado localmente e Chromium do Playwright no CI; precisam do banco e do Mailpit ativos. A [execução aprovada em `dev`](https://github.com/raulmaciel/mvp-language-learning/actions/runs/46156644138) passou migrações, tipos, lint, build, auditoria crítica, varredura de segredos, **9 testes unitários, 16 de integração, 24 de segurança e 9 E2E**.

`npm run perf:local` mede 50 sessões temporárias e remove as contas de teste ao final. O ensaio ocorreu no servidor de desenvolvimento; resultados e limites estão em [performance.md](docs/validation/performance.md). `npm run privacy:restore-drill` cria dois bancos temporários, faz backup sintético anterior a exclusões e testa o replay com bucket separado no Moto. Esse ensaio passou, mas não substitui a restauração de um backup operacional. O [roteiro completo](specs/001-aprendizado-autodidata-idiomas/quickstart.md) e as [evidências de liberação](docs/validation/release-evidence.md) distinguem testes técnicos, simulações e validações pendentes.

## Operação e liberação

Para verificar uma restauração real, mantenha o ambiente restaurado isolado da aplicação e da rede pública, aplique as migrações no banco restaurado e defina `RESTORE_DATABASE_URL` pela gestão de segredos:

```powershell
./scripts/restore-verification.ps1 -RestoreId <identificador-do-backup> -ExpectedMarkers <contagem-independente> -IsolationConfirmed
```

O destino deve ser diferente do banco ativo e não pode ter outras conexões. O script compara a contagem antes de alterar dados, relê inclusive marcadores concluídos, reaplica exclusões e falha se o ledger estiver indisponível. Só reabra o serviço depois de registrar o resultado, conferir as contagens e aprovar a verificação operacional. Nunca execute o replay contra o banco ativo nem restaure com o bucket de marcadores vindo do backup do PostgreSQL.

`npm run privacy:purge` remove concessões e sessões expiradas, verificações vencidas, respostas e auditorias de IA antigas e limites de abuso fora da janela. Agende o expurgo em produção apenas após aprovação dos prazos. Em cada implantação, aplique migrações com a credencial apropriada e registre o commit. Não use `drizzle-kit push` em produção: as migrações SQL não têm `down` automático. Para reverter código, recoloque o commit anterior; para reverter dados, restaure um backup isolado, reaplique todos os marcadores e valide antes de expor o serviço. Restaurar diretamente no banco ativo pode reintroduzir dados excluídos.

**Ainda não está liberado para produção ou coleta de dados reais.** Faltam revisão jurídica do [inventário de dados](docs/privacy-inventory.md) e do [aviso de privacidade](docs/privacy-notice-draft.md), prazos de retenção e fornecedores aprovados; catálogo real licenciado; custo faturado e alertas da IA; restauração de backup operacional; e pesquisa moderada. O [relatório de liberação](docs/validation/release-evidence.md) registra o que passou e o que segue aberto. A IA real está desligada.

## Documentação e fluxo Git

- [Especificação do produto](specs/001-aprendizado-autodidata-idiomas/spec.md), [plano técnico](specs/001-aprendizado-autodidata-idiomas/plan.md), [contrato da API](specs/001-aprendizado-autodidata-idiomas/contracts/openapi.yaml) e [segurança](specs/001-aprendizado-autodidata-idiomas/security.md).
- [Inventário de dados](docs/privacy-inventory.md), [direitos do catálogo](docs/catalog-rights.md), [custo da IA](docs/validation/ai-cost.md) e [evidências de validação](docs/validation/release-evidence.md).

`main` guarda a base estável do MVP; `dev` integra etapas implementadas e testadas. Mudanças são feitas em branches de feature, com commits pequenos e PR para `dev` após revisão. Quando os gates de liberação estiverem completos, o caminho é PR de `dev` para `main`. O histórico anterior, independente deste MVP, está preservado em `archive/pre-mvp-root`.
