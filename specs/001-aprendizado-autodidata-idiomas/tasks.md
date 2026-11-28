# Tasks: MVP de Aprendizado Autodidata de Idiomas

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [security.md](security.md), [contracts/openapi.yaml](contracts/openapi.yaml) e [quickstart.md](quickstart.md).

**Tests**: Obrigatórios pela constituição para regras, integrações e superfícies sensíveis. Os testes de cada jornada vêm antes das tarefas de implementação correspondentes; devem falhar pelo comportamento ausente e passar ao concluir a jornada.

**Organization**: Fases por jornada da especificação; tarefas finais cobrem integração, pesquisa de usabilidade e gates de liberação. Toda rota de domínio segue `contracts/openapi.yaml` e toda entrada usa validação no servidor.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode ser executada em paralelo com outras tarefas marcadas na mesma fase, em arquivos distintos, depois de suas dependências anteriores.
- **[Story]**: US1 a US6 correspondem às seis jornadas de `spec.md`.
- **Paths**: Relativos à raiz do projeto. Uma tarefa só está concluída após evidência dos critérios aplicáveis da constituição.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Criar a base executável planejada, sem alterar as decisões da arquitetura.

- [X] T001 Inicializar Next.js/TypeScript com scripts `dev`, `build`, `typecheck`, `lint` e testes em `package.json` e lockfile; fixar versões compatíveis com `plan.md`.
- [X] T002 [P] Configurar TypeScript estrito, aliases e isolamento de código servidor em `tsconfig.json` e `src/shared/server-only.ts`.
- [X] T003 [P] Configurar Vitest, Playwright e comandos separados para testes unitários, integração, segurança e E2E em `vitest.config.ts`, `playwright.config.ts` e `package.json`.
- [X] T004 [P] Criar configuração local de PostgreSQL isolado em `compose.yaml` e exemplo de variáveis para banco, IA e registro externo de exclusões sem credenciais reais em `.env.example`.
- [X] T005 [P] Configurar lint e formatação consistentes em `eslint.config.mjs` e `.prettierrc.json`.
- [X] T006 Documentar instalação, ambiente local e comandos reais em `README.md`, alinhados a `quickstart.md`.

**Checkpoint**: Projeto inicializa sem segredos reais; banco e suíte de testes podem ser executados localmente.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Identidade, persistência, validação e proteção compartilhadas por todas as jornadas.

- [X] T007 Criar conexão PostgreSQL com privilégios mínimos e migrações versionadas em `src/db/client.ts` e `drizzle.config.ts`; proibir sincronização automática em produção.
- [X] T008 [P] Configurar Better Auth com email verificado, recuperação de senha, sessão persistida e revogação após reset em `src/modules/auth/auth.ts` e `src/app/api/auth/[...all]/route.ts`; seguir `data-model.md: auth_user`, `auth_session`, `auth_account`, `auth_verification`.
- [X] T009 [P] Implementar configuração de servidor e adaptador de registro externo de exclusões em `src/shared/config.ts` e `src/modules/privacy/deletion-ledger.ts`; validar segredos/domínios, gravar escopo e HMAC de IDs antes de excluir recursos, falhar fechado se o registro não estiver disponível, expor marcadores para repetição idempotente de remoções pendentes e manter o objeto fora do backup do banco.
- [X] T010 Implementar autorização por sessão e proprietário, reautenticação para exclusão e papel `catalog_admin` em `src/modules/auth/authorization.ts`; nenhuma checagem de posse depende só da UI.
- [X] T011 [P] Implementar erro público estável, limite de corpo e logs sem conteúdo pessoal em `src/shared/http.ts` e `src/shared/logger.ts`.
- [X] T012 [P] Implementar proteção de origem/CSRF e limites persistentes por conta/IP para autenticação e mutações em `src/shared/abuse-protection.ts`.
- [X] T013 Criar migração inicial de identidade, restrições e índices em `src/db/migrations/0001_foundation.sql`, conforme `data-model.md` e configuração do Better Auth.
- [X] T014 [P] Escrever testes de autorização cruzada, sessão expirada/reset, origem, validação, limites e falha fechada do registro externo em `tests/security/foundation.test.ts`.
- [X] T015 Integrar CI com build, migrações em banco de teste, testes, análise de dependências e varredura de segredos em `.github/workflows/ci.yml`; achados críticos bloqueiam entrega.

**Checkpoint**: Uma rota protegida rejeita sessão inválida, recurso alheio e mutação de origem indevida; testes e CI registram resultado.

---

## Phase 3: User Story 1 - Começar uma sessão viável (Priority: P1)

**Goal**: Perfil, janelas, sugestão sob demanda e sessão espontânea compatível com tempo e capacidades.

**Independent Test**: Conta verificada informa perfil e inicia atividade curta sem catálogo completo; duração espontânea isolada sugere apenas leitura, escrita ou revisão, e interrupção registra só tempo efetivo.

### Tests for User Story 1

- [X] T016 [P] [US1] Escrever testes de contrato para perfil, janelas, sugestões, correção/exclusão e retomada de sessões conforme `contracts/openapi.yaml` em `tests/integration/us1-contracts.test.ts`.
- [X] T017 [P] [US1] Escrever casos unitários de ordenação determinística, restrições de 5, 10 e 20 minutos, ausência de catálogo, exercício inicial de escrita e padrão silencioso em `tests/unit/study-suggestions.test.ts`.
- [X] T018 [P] [US1] Escrever fluxo móvel de perfil, exercício inicial, sessão espontânea, interrupção e retomada em `tests/e2e/us1-first-session.spec.ts`.

### Implementation for User Story 1

- [X] T019 [US1] Criar tabelas e validações de `learner_profile` e `availability_window` em `src/db/schema/profile.ts` e `src/db/migrations/0002_profile.sql`; aplicar `data-model.md: learner_profile.auth_user_id`, `learner_profile.support_language`, `learner_profile.target_language`, `learner_profile.level`, `learner_profile.goals`, `learner_profile.interests`, `learner_profile.content_preferences`, `learner_profile.prior_experience`, `learner_profile.difficulty_by_skill`, `learner_profile.timezone`, `availability_window.user_id`, `availability_window.label`, `availability_window.duration_minutes`, `availability_window.recurrence`, `availability_window.weekdays`, `availability_window.local_start_time`, `availability_window.context`, `availability_window.can_listen`, `availability_window.can_speak`, `availability_window.can_read`, `availability_window.can_write`; incluir `learner_profile.created_at`, `learner_profile.updated_at`, `availability_window.id`, `availability_window.created_at`, `availability_window.updated_at` de `data-model.md`.
- [X] T020 [US1] Criar tabela e validações de `study_session` em `src/db/schema/study.ts` e `src/db/migrations/0003_study_session.sql`; aplicar `data-model.md: study_session.user_id`, `study_session.availability_window_id`, `study_session.activity_kind`, `study_session.skill`, `study_session.estimated_minutes`, `study_session.actual_seconds`, `study_session.state`, `study_session.started_at`, `study_session.ended_at`, `study_session.perceived_difficulty`, `study_session.comprehension`; incluir `study_session.id`, `study_session.material_id`, `study_session.learner_material_id` de `data-model.md`.
- [X] T021 [US1] Implementar serviços de perfil e janelas com edição e exclusão sem alterar histórico em `src/modules/profile/service.ts`.
- [X] T022 [US1] Implementar sugestão determinística por nível, interesse, duração, capacidade, revisão pendente e variedade em `src/modules/study/suggestions.ts`; sem catálogo, oferecer instrução fixa curta de escrita ligada ao interesse, e para duração isolada desativar áudio/fala até escolha explícita.
- [X] T023 [US1] Implementar serviço de sessões com escolha, interrupção, retomada no mesmo ID, tempo acumulado, conclusão, correção e exclusão seletiva em `src/modules/study/sessions.ts`; exclusão usa `src/modules/privacy/deletion-ledger.ts` e sessão concluída não retoma.
- [X] T024 [US1] Expor rotas protegidas de perfil, janelas, sugestões, sessões e retomada em `src/app/api/v1/me/profile/route.ts`, `src/app/api/v1/me/windows/route.ts`, `src/app/api/v1/me/windows/[windowId]/route.ts`, `src/app/api/v1/me/suggestions/route.ts`, `src/app/api/v1/me/sessions/route.ts`, `src/app/api/v1/me/sessions/[sessionId]/route.ts` e `src/app/api/v1/me/sessions/[sessionId]/resume/route.ts`.
- [X] T025 [US1] Criar telas móveis de cadastro/entrada, perfil, janelas, exercício inicial de escrita e sessão com interrupção/retomada em `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx`, `src/app/(app)/study/page.tsx` e `src/app/(app)/profile/page.tsx`, com estados vazios e erros recuperáveis.

**Checkpoint**: US1 passa seus testes sem depender de IA ou das áreas P2.

---

## Phase 4: User Story 2 - Consumir conteúdo e guardar descobertas (Priority: P1)

**Goal**: Catálogo curado e legalmente acessível, consumo registrado e itens salvos com contexto.

**Independent Test**: Filtrar material, registrar leitura/escuta e salvar palavra ou chunk com origem; conteúdo não autorizado não é servido internamente.

### Tests for User Story 2

- [X] T026 [P] [US2] Escrever testes de contrato para listagem paginada de `/me/materials`, busca por expressão e salvamento/reuso de `/me/items`, inclusão/listagem paginada de `/me/items/{itemId}/contexts`, correção/exclusão e listas conforme `contracts/openapi.yaml` em `tests/integration/us2-content-contracts.test.ts`; conferir páginas sem repetição/omissão, 201/200/409, contexto zero ou múltiplo e Idempotency-Key.
- [X] T027 [P] [US2] Escrever testes de publicação, direitos, URL externa, frequência, normalização NFKC/espaços/minúsculas, concorrência que não duplica `study_item`, 401 sem sessão e 404 para item/material alheio, isolamento em listagens pessoais e chave repetida com corpo diferente, outro item da rota ou propriedades JSON reordenadas em `tests/security/us2-content-rights.test.ts`.
- [X] T028 [P] [US2] Escrever fluxo móvel de registro e retorno à lista de materiais pessoais, item encontrado em dois materiais com contextos preservados e correção/marcação/exclusão em `tests/e2e/us2-content.spec.ts`.

### Implementation for User Story 2

- [X] T029 [US2] Criar esquema de catálogo e migração em `src/db/schema/content.ts` e `src/db/migrations/0004_catalog.sql`; aplicar `data-model.md: material.kind`, `material.url`, `material.body`, `material.transcript`, `material.estimated_minutes`, `material.level`, `material.source_name`, `material.source_url`, `material.access_conditions`, `material.license`, `material.rights_evidence_ref`, `material.rights_reviewed_at`, `material.supports_shadowing`, `material.available`, `material.published_at`, `lexicon_entry.kind`, `lexicon_entry.level`, `lexicon_entry.frequency_band`, `lexicon_entry.frequency_source`, `lexicon_entry.communicative_function`, `lexicon_entry.example`, `lexicon_entry.audio_url`, `lexicon_entry.license`, `lexicon_entry.source_name`, `lexicon_entry.rights_evidence_ref`; incluir `material.id`, `material.title`, `material.description`, `material.topics`, `lexicon_entry.id`, `lexicon_entry.expression`, `lexicon_entry.meaning`, `lexicon_entry.topic` de `data-model.md`.
- [X] T030 [US2] Criar esquema pessoal e migração em `src/db/schema/learner-content.ts` e `src/db/migrations/0005_learner_content.sql`; aplicar `data-model.md: learner_material.user_id`, `learner_material.material_id`, `learner_material.external_url`, `learner_material.external_title`, `learner_material.status`, `learner_material.interest_state`, `learner_material.difficulty_rating`, `learner_material.comprehension_rating`, `study_item.user_id`, `study_item.lexicon_entry_id`, `study_item.kind`, `study_item.expression`, `study_item.normalized_expression`, `study_item.meaning`, `study_item.communicative_function`, `study_item.example`, `study_item.frequency_band`, `study_item.frequency_source`, `study_item.known_state`, `item_context.user_id`, `item_context.study_item_id`, `item_context.material_id`, `item_context.learner_material_id`, `item_context.excerpt`, `item_context.location`, `item_list.user_id`, `item_list.name`, `item_list_entry.list_id`, `item_list_entry.study_item_id`, `item_list_entry.sort_order`; incluir `learner_material.id`, `learner_material.created_at`, `learner_material.completed_at`, `study_item.id`, `study_item.created_at`, `study_item.updated_at`, `item_context.id`, `item_context.created_at`, `item_list.id` de `data-model.md`; implementar `content_write_request` com `content_write_request.user_id`, `content_write_request.scope`, `content_write_request.idempotency_key`, `content_write_request.request_hash`, `content_write_request.result_id`, `content_write_request.context_id`, `content_write_request.response_status`, `content_write_request.created_at` conforme `data-model.md`.
- [X] T031 [US2] Implementar curadoria e publicação restrita a `catalog_admin`, com verificação de direitos, fonte e acesso, em `src/modules/content/catalog-publication.ts`; sem evidência, expor somente link/metadados permitidos.
- [X] T032 [US2] Implementar busca filtrada e paginada de materiais e léxico, incluindo frequência documentada e chunks com função/exemplo, em `src/modules/content/catalog.ts`.
- [X] T033 [US2] Implementar listagem paginada de materiais/contextos por proprietário, registro/correção/exclusão de material sem fetch, reuso transacional de item por `(user_id, kind, normalized_expression)`, inclusão idempotente de contexto e listas em `src/modules/content/learner-content.ts`; mesma chave/rota/corpo devolve resultado anterior, mudança de rota ou corpo com a mesma chave gera conflito, exclusões usam `src/modules/privacy/deletion-ledger.ts`.
- [X] T034 [US2] Expor rotas de catálogo e recursos pessoais com validação de entrada e posse na mesma consulta em `src/app/api/v1/materials/route.ts`, `src/app/api/v1/lexicon/route.ts`, `src/app/api/v1/me/materials/route.ts`, `src/app/api/v1/me/materials/[entryId]/route.ts`, `src/app/api/v1/me/items/route.ts`, `src/app/api/v1/me/items/[itemId]/route.ts`, `src/app/api/v1/me/items/[itemId]/contexts/route.ts`, `src/app/api/v1/me/item-lists/route.ts` e `src/app/api/v1/me/item-lists/[listId]/items/route.ts`.
- [X] T035 [US2] Criar telas móveis de catálogo, lista de materiais pessoais, texto, áudio/link, léxico, busca de item por expressão, múltiplos contextos paginados, correção/marcação/exclusão e listas em `src/app/(app)/content/page.tsx` e `src/app/(app)/items/page.tsx`, mostrando fonte e condições de acesso.
- [X] T036 [US2] Criar dados de teste com direitos fictícios e verificador de contagem por nível em `src/db/seeds/catalog-fixtures.ts` e `tests/integration/us2-catalog-minimum.test.ts`; conferir os mínimos de `spec.md` sem publicar obras reais sem aprovação.

**Checkpoint**: US2 passa testes com catálogo de teste autorizado; a aprovação do catálogo real permanece gate de liberação.

---

## Phase 5: User Story 3 - Revisar vocabulário e chunks (Priority: P1)

**Goal**: Transformar item salvo em cartão e agendar revisões sem punir prática manual.

**Independent Test**: Criar cartão de item próprio, responder nas quatro classificações, ver próxima data e revisar manualmente sem adiar pendência.

### Tests for User Story 3

- [X] T037 [P] [US3] Escrever testes unitários de ordem `again ≤ hard ≤ good ≤ easy`, vencimento, ordenação por `due_at`/última avaliação/criação e revisão manual em `tests/unit/review-scheduler.test.ts`.
- [X] T038 [P] [US3] Escrever testes de contrato, transação, idempotência, posse de cartão, marcação de item conhecido sem mudar vencimento e histórico paginado com `previousDueAt`/`nextDueAt` e filtro `cardId` autorizado em `tests/integration/us3-reviews.test.ts`.
- [X] T039 [P] [US3] Escrever fluxo móvel de cartão, resposta e histórico paginado que mostra vencimentos anterior/novo e revisão manual em `tests/e2e/us3-review.spec.ts`.

### Implementation for User Story 3

- [X] T040 [US3] Criar tabelas e índices em `src/db/schema/review.ts` e `src/db/migrations/0006_review.sql`; aplicar `data-model.md: review_card.user_id`, `review_card.study_item_id`, `review_card.stage`, `review_card.due_at`, `review_card.last_reviewed_at`, `review_card.suspended_at`, `review_event.user_id`, `review_event.card_id`, `review_event.rating`, `review_event.reviewed_at`, `review_event.previous_due_at`, `review_event.next_due_at`, `review_event.manual`, `review_event.idempotency_key`; incluir `review_card.id`, `review_card.created_at`, `review_event.id` de `data-model.md`; indexar `review_event(user_id, reviewed_at, id)` para cursor estável do histórico.
- [X] T041 [US3] Implementar agenda determinística, fila por vencimento/avaliação/criação e histórico paginado por `(reviewed_at,id)` da própria conta em `src/modules/review/service.ts`; filtro `cardId` exige posse, suspensão e resposta são transacionais, revisão manual preserva vencimento salvo reagendamento explícito.
- [X] T042 [US3] Expor criação de cartão, fila vencida/manual, histórico paginado e resposta idempotente em `src/app/api/v1/me/reviews/cards/route.ts`, `src/app/api/v1/me/reviews/due/route.ts`, `src/app/api/v1/me/reviews/history/route.ts` e `src/app/api/v1/me/reviews/[cardId]/answers/route.ts`.
- [X] T043 [US3] Criar tela móvel de cartões, classificação, próxima data e histórico paginado com vencimento anterior/novo e revisão manual em `src/app/(app)/reviews/page.tsx`, com estado sem pendências.

**Checkpoint**: US1–US3 fecham o primeiro ciclo P1 de perfil → sessão → conteúdo → item → revisão; progresso completo entra em US6.

---

## Phase 6: User Story 4 - Praticar as quatro habilidades (Priority: P2)

**Goal**: Reading, listening, speaking com shadowing e writing com versões e registros por habilidade.

**Independent Test**: Em cada nível, concluir e registrar uma atividade de até 10 minutos para cada habilidade; shadowing funciona sem microfone e escrita preserva versões.

### Tests for User Story 4

- [X] T044 [P] [US4] Escrever testes de contrato e integração de escrita/versionamento idempotente, conflito de mesma chave com corpo diferente, exclusão de texto e registros por habilidade em `tests/integration/us4-practice.test.ts`.
- [X] T045 [P] [US4] Escrever testes móveis de áudio repetível, microfone negado, perguntas genéricas de leitura com 2 minutos restantes, escrita com falha de rede e sugestão opcional de item salvo em `tests/e2e/us4-skills.spec.ts`.
- [X] T046 [P] [US4] Escrever verificação de cobertura de quatro habilidades nos quatro níveis em `tests/integration/us4-level-coverage.test.ts`.

### Implementation for User Story 4

- [X] T047 [US4] Criar esquema de escrita e relação sessão–item em `src/db/schema/practice.ts` e `src/db/migrations/0007_practice.sql`; aplicar `data-model.md: writing_document.user_id`, `writing_document.prompt`, `writing_document.topic`, `writing_document.create_idempotency_key`, `writing_document.deleted_at`, `writing_version.document_id`, `writing_version.user_id`, `writing_version.body`, `writing_version.version_number`, `writing_version.idempotency_key`, `session_item.session_id`, `session_item.study_item_id`, `session_item.role`; incluir `writing_document.id`, `writing_document.created_at`, `writing_document.updated_at`, `writing_version.id`, `writing_version.created_at` de `data-model.md`.
- [X] T048 [US4] Implementar registro de leitura/escuta, tempo por habilidade e sugestão opcional de itens salvos para fala/escrita em `src/modules/practice/activities.ts`.
- [X] T049 [US4] Implementar criação, versionamento imutável e exclusão de escrita em `src/modules/practice/writing.ts`; mesma chave e corpo retornam documento/versão existente, corpo diferente com mesma chave gera conflito, e exclusão confirma marcador em `src/modules/privacy/deletion-ledger.ts`.
- [X] T050 [US4] Expor textos, versões e exclusão protegidos com Idempotency-Key nos POST em `src/app/api/v1/me/writings/route.ts`, `src/app/api/v1/me/writings/[writingId]/versions/route.ts` e `src/app/api/v1/me/writings/[writingId]/route.ts`.
- [X] T051 [US4] Criar interfaces móveis de leitura e escuta com conclusão, repetição, avaliação e perguntas genéricas opcionais após leitura quando restarem 2 minutos em `src/app/(app)/practice/reading/page.tsx` e `src/app/(app)/practice/listening/page.tsx`.
- [X] T052 [US4] Criar shadowing com áudio autorizado, repetição livre, gravação local opcional e alternativa sem microfone em `src/app/(app)/practice/speaking/page.tsx`; não enviar gravações ao servidor.
- [X] T053 [US4] Criar editor de escrita com versões, estado de salvamento e itens salvos sugeridos sem obrigação em `src/app/(app)/practice/writing/page.tsx`.

**Checkpoint**: As quatro habilidades são exercitáveis sem IA; áudio e gravação respeitam permissão e direitos.

---

## Phase 7: User Story 5 - Receber ajuda opcional da IA (Priority: P2)

**Goal**: Explicações e melhoria de texto sob demanda, com limites, custo controlado e alternativa manual.

**Independent Test**: Consultar saldo, pedir ajuda e simular cota diária, orçamento global, timeout e resposta incerta sem perder texto nem chamar provedor além do teto.

### Tests for User Story 5

- [X] T054 [P] [US5] Escrever testes de contrato de `/me/ai/quota`, explicações, feedback e erros conforme `contracts/openapi.yaml` em `tests/integration/us5-ai-contracts.test.ts`.
- [X] T055 [P] [US5] Escrever testes de concorrência, idempotência, orçamento, timeout, segredo ausente e ausência de prompt nos logs em `tests/security/us5-ai-abuse.test.ts`.
- [X] T056 [P] [US5] Escrever fluxo móvel de explicação, sugestão editável e continuidade sem IA em `tests/e2e/us5-ai.spec.ts`.

### Implementation for User Story 5

- [X] T057 [US5] Criar tabelas de cota e auditoria mínima em `src/db/schema/ai.ts` e `src/db/migrations/0008_ai_usage.sql`; aplicar `data-model.md: ai_usage_daily.user_id`, `ai_usage_daily.local_date`, `ai_usage_daily.request_count`, `ai_usage_daily.reserved_cost_micro_usd`, `ai_usage_daily.actual_cost_micro_usd`, `ai_usage_monthly.month_utc`, `ai_usage_monthly.reserved_cost_micro_usd`, `ai_usage_monthly.actual_cost_micro_usd`, `ai_request_audit.user_id`, `ai_request_audit.idempotency_key`, `ai_request_audit.purpose`, `ai_request_audit.provider_code`, `ai_request_audit.model_code`, `ai_request_audit.status`, `ai_request_audit.input_tokens`, `ai_request_audit.output_tokens`, `ai_request_audit.estimated_cost_micro_usd`; incluir `ai_usage_daily.updated_at`, `ai_usage_monthly.updated_at`, `ai_request_audit.id`, `ai_request_audit.created_at` de `data-model.md`.
- [X] T058 [US5] Definir interface interna `AIProvider` e validação de resposta de explicação/feedback em `src/modules/ai/provider.ts`, isolando SDK e limitando dados enviados.
- [X] T059 [US5] Implementar adaptador inicial configurável, timeout, erro seguro e saída validada em `src/modules/ai/providers/openai.ts`; chave permanece só no servidor e texto não entra em logs.
- [X] T060 [US5] Implementar reserva atômica, acerto e consulta de saldo com teto inicial de 10 pedidos/dia e US$ 25/mês em `src/modules/ai/quota.ts`; distinguir cota individual, orçamento global e indisponibilidade.
- [X] T061 [US5] Implementar serviço de explicações de palavra, chunk e gramática e sugestões de escrita que não alteram o original em `src/modules/ai/service.ts`.
- [X] T062 [US5] Expor saldo, explicação e feedback com Idempotency-Key e validação de posse em `src/app/api/v1/me/ai/quota/route.ts`, `src/app/api/v1/me/ai/explanations/route.ts` e `src/app/api/v1/me/ai/writing-feedback/route.ts`.
- [X] T063 [US5] Criar componentes de aviso de compartilhamento, saldo, motivo de bloqueio, incerteza e aceitação opcional em `src/app/(app)/practice/ai-help.tsx`.

**Checkpoint**: IA pode falhar ou ser suspensa sem bloquear estudo, texto ou progresso.

---

## Phase 8: User Story 6 - Ajustar rotina e acompanhar progresso (Priority: P2)

**Goal**: Mostrar histórico e totais corretos, editar metas e ajustar rotina sem reescrever sessões.

**Independent Test**: Completar/interromper sessões em habilidades distintas, verificar soma de tempo efetivo, editar meta/perfil/janela e confirmar histórico preservado.

### Tests for User Story 6

- [X] T064 [P] [US6] Escrever testes de contrato e agregação de painel, histórico e metas em `tests/integration/us6-progress.test.ts`.
- [X] T065 [P] [US6] Escrever fluxo móvel de ajuste de janela/meta e painel sem mensagens punitivas em `tests/e2e/us6-progress.spec.ts`.

### Implementation for User Story 6

- [X] T066 [US6] Criar esquema de metas em `src/db/schema/goals.ts` e `src/db/migrations/0009_goals.sql`; aplicar `data-model.md: learner_goal.user_id`, `learner_goal.target_minutes_week`, `learner_goal.target_sessions_week`; incluir `learner_goal.id`, `learner_goal.updated_at` de `data-model.md`.
- [X] T067 [US6] Implementar agregações por dia, semana e habilidade a partir de sessões reais e revisões, sem duplicar tempo, em `src/modules/progress/service.ts`.
- [X] T068 [US6] Expor painel e metas protegidos em `src/app/api/v1/me/progress/route.ts` e `src/app/api/v1/me/goals/route.ts`.
- [X] T069 [US6] Criar painel móvel com sessões, itens, revisões e metas ajustáveis em `src/app/(app)/progress/page.tsx`, incluindo estados vazios.

**Checkpoint**: SC-006 confere painel com histórico; alterações de rotina afetam sugestões futuras, não sessões antigas.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Fechar o ciclo completo, comprovar conformidade e preparar liberação sem assumir aprovações externas.

- [ ] T070 Implementar exportação JSON completa após reautenticação e exclusão de conta com marcador externo em `src/modules/privacy/account-deletion.ts`, `src/modules/privacy/export.ts`, `src/app/api/v1/me/account/route.ts`, `src/app/api/v1/me/privacy/export/route.ts` e `src/app/(app)/settings/privacy/page.tsx`; não incluir segredos, usar resposta sem cache e apagar todos os dados ativos.
- [ ] T071 Implementar expiração de metadados e reaplicação dos marcadores externos de exclusões de conta e recursos após restauração em `src/modules/privacy/retention.ts` e `scripts/restore-verification.ps1`; depende de T070, segue prazos aprovados e bloqueia reabertura até concluir replay.
- [ ] T072 Escrever testes de exportação, exclusão de conta/recurso, retenção, restauração de backup anterior às exclusões, acesso cruzado e ausência de dados sensíveis em `tests/security/privacy-lifecycle.test.ts`.
- [ ] T073 [P] Revisar navegação móvel, teclado, rótulos, contraste, alternativa ao áudio e estados de falha em `tests/e2e/accessibility.spec.ts` e `src/app/(app)/layout.tsx`.
- [ ] T074 [P] Medir p95, memória e custo de banco, serviço web e registro externo de exclusões sob carga inicial do plano e registrar resultados e ajustes em `docs/validation/performance.md`.
- [ ] T075 Registrar inventário por categoria, incluindo marcadores externos de exclusão, com finalidade, base legal proposta, acesso, retenção, exclusão e fornecedor em `docs/privacy-inventory.md`; obter aprovação legal/operacional antes de coletar dados reais.
- [ ] T076 Registrar fonte, condições de acesso, licença/evidência e revisão de cada material do catálogo mínimo em `docs/catalog-rights.md`; obter aprovação de publicação antes de servir obras reais.
- [ ] T077 Medir custo real das duas funções de IA, confirmar teto individual/global e ativar alertas em `docs/validation/ai-cost.md`; obter aprovação operacional antes de abrir IA real.
- [ ] T078 Executar roteiro `quickstart.md`, testes técnicos SC-002, SC-004 a SC-006, restauração anterior a exclusões de cada escopo e pesquisa moderada SC-001, SC-003 e SC-007; registrar amostra, resultados e falhas em `docs/validation/release-evidence.md`.
- [ ] T079 Atualizar `README.md` com configuração final, comandos reais, operação, rollback e limitações verificadas; bloquear liberação enquanto faltar gate de `security.md` ou evidência de CI em `docs/validation/release-evidence.md`.

**Checkpoint**: Liberação somente após evidências técnicas e aprovações de privacidade, catálogo e custo; nenhum checkbox representa aprovação presumida.

---

## Dependencies & Execution Order

### Phase Dependencies

1. Setup (T001–T006) antecede Foundation (T007–T015); Foundation bloqueia todas as jornadas.
2. US1 (T016–T025) fornece perfil, sugestões e sessões. US2 (T026–T036) fornece conteúdo e itens. US3 (T037–T043) usa itens de US2. Juntas, US1–US3 formam o primeiro ciclo P1.
3. US4 (T044–T053) usa sessões de US1 e itens de US2. US5 (T054–T063) usa escrita de US4. US6 (T064–T069) usa sessões de US1 e pode agregar itens/revisões quando US2–US3 estiverem presentes.
4. Polish (T070–T079) depende das jornadas afetadas; os gates de produção exigem todas as seis jornadas do MVP e as aprovações registradas.

### Within Each User Story

- Escrever testes observáveis antes das implementações correspondentes; confirmar a falha inicial. Depois criar esquema/migração → serviço → rota → UI → executar testes da jornada.
- Consultas de dados pessoais filtram o proprietário na mesma operação. Migrações rodam primeiro em teste. Chamadas de IA reservam orçamento antes de acessar o provedor.
- Os mínimos do catálogo e os testes de aceitação usam os quatro níveis; fixtures não substituem licença de conteúdo real.

### Parallel Opportunities

- Após T001, T002–T005 atuam em arquivos distintos. Na fundação, T008, T009, T011, T012 e T014 podem avançar em arquivos separados após T007 quando necessário.
- Após a fundação, os testes marcados `[P]` de cada jornada podem ser escritos em paralelo. US1 e US2 podem avançar em paralelo; US3 aguarda itens de US2; US4 aguarda sessões e itens; US5 aguarda escrita; US6 pode iniciar agregações após US1.
- T070 usa o adaptador de T009; T071 depende de T070 e do registro de exclusões produzido por US1/US2/US4; T072 verifica ambos. T075–T077 são revisões de liberação por responsáveis distintos e não autorizam publicação automaticamente.

## Parallel Example: User Story 2

```text
T026: contrato de catálogo e itens em tests/integration/us2-content-contracts.test.ts
T027: direitos, URL externa e duplicação em tests/security/us2-content-rights.test.ts
T028: fluxo móvel em tests/e2e/us2-content.spec.ts
```

## Parallel Example: User Story 4

```text
T044: contratos e versionamento em tests/integration/us4-practice.test.ts
T045: áudio, escrita e microfone em tests/e2e/us4-skills.spec.ts
T046: cobertura por nível em tests/integration/us4-level-coverage.test.ts
```

## Implementation Strategy

1. **Primeiro incremento P1**: concluir T001–T043 e demonstrar o ciclo de perfil, sugestão, estudo, item salvo e revisão. O painel completo ainda requer US6.
2. **MVP especificado**: concluir também US4–US6 e as tarefas transversais. IA é opcional durante o estudo, mas as funções limitadas de US5 pertencem ao escopo do lançamento definido em `spec.md`.
3. **Liberação**: executar `quickstart.md`, registrar SC-001 a SC-007 e cumprir os gates de `security.md`. Aprovações legais e operacionais em T075–T077 são resultados externos, não decisões presumidas pelo código.

## Notes

- A checklist `checklists/pre-tasks.md` pertence à revisão de requisitos; gerar tarefas não marca seus itens como aprovados.
- Nenhuma tarefa implementa geração de rotina, exercícios ou exemplos abertos por IA, redes sociais, certificação ou avaliação avançada de pronúncia.
- O projeto ainda não tem branch Git; `001-aprendizado-autodidata-idiomas` é o identificador da feature Spec Kit.
