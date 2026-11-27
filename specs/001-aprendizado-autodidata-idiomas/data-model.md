# Modelo de dados — MVP de idiomas

**Status:** desenho lógico para planejar migrações; não é código nem esquema executável.
Identificadores de domínio são UUID; `auth_user_id` segue o identificador textual do provedor
de autenticação. Datas e instantes são armazenados em UTC; o fuso do estudante é usado apenas
para janelas, dia de estudo e exibição. Todos os recursos pessoais têm dono explícito.

## Identidade e perfil

| Entidade | Campos principais | Regras e relações |
|---|---|---|
| `auth_user`, `auth_session`, `auth_account`, `auth_verification` | Campos controlados por Better Auth | Não duplicar senha no domínio. Sessões expiram/revogam; email verificado antes do acesso. |
| `learner_profile` | `auth_user_id` PK/FK, `support_language=pt`, `target_language=en`, `level`, `goals`, `interests`, `content_preferences`, `prior_experience`, `difficulty_by_skill`, `timezone`, `created_at`, `updated_at` | Um perfil por usuário. Português é idioma de apoio, não declaração de idioma nativo; inglês é o alvo único. Texto com tamanho máximo; interesses e preferências de vocabulário controlado ou lista limitada. |
| `availability_window` | `id`, `user_id`, `label`, `duration_minutes`, `recurrence`, `weekdays`, `local_start_time?`, `context`, `can_listen`, `can_speak`, `can_read`, `can_write`, `created_at`, `updated_at` | 1:N com usuário. Duração de 1 a 180 min; ao menos uma capacidade verdadeira; recorrência `none/daily/weekdays/weekly`. Não atribui atividade antecipadamente. |

`level` usa escala declarada e limitada (`beginner`, `elementary`, `intermediate`, `advanced`)
sem certificação. Um perfil incompleto pode existir; `support_language` e `target_language`
são constantes do lançamento, enquanto `level`, objetivo e um interesse são requeridos para
personalização completa. Limites de
comprimento são aplicados nos contratos e na persistência conforme o campo.

## Catálogo, materiais e itens de estudo

| Entidade | Campos principais | Regras e relações |
|---|---|---|
| `material` | `id`, `kind` (`short_text/audio/video/external`), `title`, `description`, `url?`, `body?`, `transcript?`, `estimated_minutes`, `level`, `topics`, `source_name`, `source_url`, `access_conditions`, `license`, `rights_evidence_ref?`, `rights_reviewed_at?`, `supports_shadowing`, `available`, `published_at?` | Catálogo curado. `body`/`transcript` só com direito de reprodução registrado. Shadowing exige referência de áudio autorizada e revisão de direitos. |
| `lexicon_entry` | `id`, `kind`, `expression`, `meaning`, `level`, `topic?`, `frequency_band?`, `frequency_source?`, `communicative_function?`, `example?`, `audio_url?`, `license`, `source_name`, `rights_evidence_ref?` | Catálogo curado de palavras/chunks. Palavra do mínimo de liberação exige frequência documentada; chunk exige função comunicativa e exemplo. Exemplo e áudio exigem direito de uso. |
| `learner_material` | `id`, `user_id`, `material_id?`, `external_url?`, `external_title?`, `status`, `interest_state?` (`interesting/neutral/not_interesting`), `difficulty_rating?`, `comprehension_rating?`, `created_at`, `completed_at?` | Registro pessoal de material curado ou externo. Um registro ativo por usuário/material curado; URL externa é metadado, não cópia de conteúdo. Lista própria ordenada por `(created_at, id)` decrescente. |
| `study_item` | `id`, `user_id`, `lexicon_entry_id?`, `kind` (`word/chunk`), `expression`, `normalized_expression`, `meaning`, `communicative_function?`, `example?`, `frequency_band?`, `frequency_source?`, `known_state` (`unknown/known`, padrão `unknown`), `created_at`, `updated_at` | Palavra ou chunk do usuário, opcionalmente originado do catálogo. Unicidade `(user_id, kind, normalized_expression)` no idioma-alvo fixo; concorrência usa essa restrição para reutilizar o item. Frequência sempre com fonte quando informada. Marcar conhecido não muda o cartão automaticamente. |
| `item_context` | `id`, `user_id`, `study_item_id`, `material_id?`, `learner_material_id?`, `excerpt?`, `location?`, `created_at` | Vários contextos por item. Trechos externos só se o usuário puder salvar a citação curta; nunca importar obras completas. |
| `content_write_request` | `user_id`, `scope` (`material_register/item_save/context_add`), `idempotency_key`, `request_hash`, `result_id`, `context_id?`, `response_status`, `created_at` | Unicidade `(user_id, scope, idempotency_key)`. Na mesma transação do conteúdo, grava hash do pedido e IDs do resultado sem armazenar texto. Mesmo pedido retorna o mesmo recurso sem novo efeito; chave com corpo diferente dá conflito. Marcadores pertencem à conta e expiram com sua exclusão. |
| `item_list` e `item_list_entry` | `id`, `user_id`, `name`; `list_id`, `study_item_id`, `sort_order` | Listas pessoais. Entrada única por par lista/item; a lista e o item devem pertencer ao mesmo usuário. |

Materiais curados não contêm dados de estudante. O catálogo publicável contém, em cada um dos
quatro níveis, os mínimos de textos, escuta, links, shadowing, palavras e chunks de `spec.md`.
A checagem de publicação conta apenas registros disponíveis e com fonte, acesso, direitos e
revisão comprovados. Conteúdo reproduzido no app exige evidência de permissão; sem ela, o
registro fica restrito a link e metadados permitidos. Materiais externos não são buscados pelo
servidor para evitar riscos de SSRF e direitos autorais.
Listagens pessoais de materiais e contextos usam cursor estável com `(created_at, id)`
decrescente e limite do contrato. Toda leitura e mutação de `learner_material`, `study_item`,
`item_context` e `content_write_request` filtra `user_id` da sessão na mesma consulta; um
`learner_material_id` usado como origem também deve pertencer ao estudante. Ao salvar expressão
já existente, manter o significado atual e inserir apenas o novo contexto solicitado. A mesma
chave de pedido não gera novo contexto; significado diferente exige correção explícita do item.
Para `normalized_expression`, aplicar Unicode NFKC, remover espaços nas pontas, colapsar espaços
internos e converter para minúsculas em inglês; preservar `expression` original para exibição.
Correção de expressão recalcula a chave e respeita a mesma unicidade transacional.
O `request_hash` usa método, rota, ID do recurso da rota quando houver e campos validados
em ordem canônica, não os bytes originais do JSON; reordenação de propriedades não altera
o resultado de idempotência. Reutilizar uma chave em outro item ou com outro corpo dá conflito.

## Sessões e progresso

| Entidade | Campos principais | Regras e relações |
|---|---|---|
| `study_session` | `id`, `user_id`, `availability_window_id?`, `activity_kind`, `skill`, `material_id?`, `learner_material_id?`, `estimated_minutes`, `actual_seconds`, `state`, `started_at`, `ended_at?`, `perceived_difficulty?`, `comprehension?` | `state`: `active/completed/interrupted`. Uma sugestão só vira sessão após escolha. Tempo acumulado só a partir de `actual_seconds` válido; não contabilizar tempo estimado. |
| `session_item` | `session_id`, `study_item_id`, `role` (`discovered/practiced`) | Liga leitura/escuta aos itens descobertos e escrita/fala aos itens usados; ambos do mesmo usuário. |
| `learner_goal` | `id`, `user_id`, `target_minutes_week?`, `target_sessions_week?`, `updated_at` | Metas flexíveis; nunca usadas para punir pausas. |

O painel calcula totais a partir de `study_session` e da agenda de revisão; não mantém
contadores duplicados no MVP. Sessões antigas não mudam quando perfil ou janelas mudam.
Transições permitidas: `active → interrupted/completed`, `interrupted → active/completed` e
nenhuma saída de `completed`. A retomada usa o mesmo ID e preserva `actual_seconds` já
registrado; a conclusão recebe o total acumulado, substitui o valor anterior e não soma novamente
o tempo já salvo. Correção de duração/percepção de sessão própria
encerrada não muda seu estado; exclusão remove sua contribuição do painel e relações dependentes.

## Revisão espaçada

| Entidade | Campos principais | Regras e relações |
|---|---|---|
| `review_card` | `id`, `user_id`, `study_item_id`, `stage`, `due_at`, `last_reviewed_at?`, `suspended_at?`, `created_at` | No máximo um cartão ativo por item. Índice `(user_id, due_at)` para pendências. |
| `review_event` | `id`, `user_id`, `card_id`, `rating`, `reviewed_at`, `previous_due_at`, `next_due_at`, `manual`, `idempotency_key` | Histórico imutável; rating `again/hard/good/easy`. Unicidade `(user_id, idempotency_key)` evita duplicar resposta. Listagem própria por `(reviewed_at, id)` decrescente. |

O MVP usa uma política determinística e testável, versionada no serviço de domínio: `again`
volta ao estágio inicial, `hard` avança no máximo um estágio, `good` avança um e `easy` avança
mais rapidamente. Intervalos sugeridos: 1, 3, 7, 14 e 30 dias, com teto configurável. Para o
mesmo estado inicial, `again ≤ hard ≤ good ≤ easy` no próximo prazo. Revisão manual é prática
sem mudança de `due_at` por padrão; uma decisão explícita de reagendar gera evento distinto.
Atualização de cartão e inserção de evento ocorrem na mesma transação.
Na fila de pendentes, ordenar `due_at` crescente, depois última avaliação na ordem
`again`, `hard`, sem avaliação, `good`, `easy` e finalmente `created_at` crescente.

## Escrita e IA

| Entidade | Campos principais | Regras e relações |
|---|---|---|
| `writing_document` | `id`, `user_id`, `prompt?`, `topic?`, `create_idempotency_key`, `created_at`, `updated_at`, `deleted_at?` | Documento do estudante. Chave de criação única por usuário; a exclusão elimina versões e referências associadas. |
| `writing_version` | `id`, `document_id`, `user_id`, `body`, `version_number`, `idempotency_key`, `created_at` | Versões imutáveis; únicas `(document_id, version_number)` e `(user_id, idempotency_key)` para repetir o mesmo salvamento sem duplicar. Limite de tamanho no contrato. |
| `ai_usage_daily` | `user_id`, `local_date`, `request_count`, `reserved_cost_micro_usd`, `actual_cost_micro_usd`, `updated_at` | Uma linha por usuário/dia no fuso declarado. Reserva e incremento atômicos antes de chamar provedor; saldo visível deriva do teto configurado menos `request_count`. |
| `ai_usage_monthly` | `month_utc`, `reserved_cost_micro_usd`, `actual_cost_micro_usd`, `updated_at` | Teto global. Ajuste de reserva após resposta ou falha; sem armazenar prompt/resposta. |
| `ai_request_audit` | `id`, `user_id`, `idempotency_key`, `purpose`, `provider_code`, `model_code`, `status`, `input_tokens?`, `output_tokens?`, `estimated_cost_micro_usd`, `created_at` | Metadados mínimos para custo e abuso; unicidade `(user_id, idempotency_key)` evita reserva duplicada. Não guarda texto, prompt, resposta ou chave. Retenção proposta: 30 dias. |

Nas operações de escrita, repetir a mesma chave com o mesmo corpo retorna o registro existente;
reutilizá-la com conteúdo diferente gera conflito. Chaves de criação de documento e de versão
têm escopos distintos.

O texto enviado à IA é limitado e minimizado; identificador pessoal não é enviado. A resposta
é validada antes de chegar ao cliente e jamais sobrescreve uma versão de escrita. Não armazenar
áudio ou gravação do usuário no servidor no primeiro lançamento. O estado de disponibilidade
combina cota individual, orçamento global e saúde do provedor; quando um bloqueio ocorre, a
resposta identifica o motivo e, para cota diária, a próxima renovação no fuso do perfil.

## Exclusão, retenção e restauração

- Exclusão de conta inicia revogação de sessão e remoção transacional dos dados pessoais ativos,
  inclusive textos, itens, contextos, cartões, eventos, sessões e registros de uso. Catálogo
  público permanece. Antes da remoção, gravar e confirmar um marcador de exclusão fora do backup
  do banco. A operação tem proteção contra repetição.
- O marcador mínimo contém escopo (`account/session/material/item/writing`), HMAC do
  identificador da conta e, para exclusão seletiva, HMAC do identificador do recurso, além do
  instante de exclusão; não contém email ou texto de estudo. Fica em armazenamento de objetos
  privado, separado do ciclo de restauração do PostgreSQL, com acesso restrito, criptografia e
  chave em secret manager. Reter chaves de verificação necessárias durante a janela de backup;
  prazo e fornecedor finais exigem aprovação.
- Exclusão seletiva de sessão, registro de material, item ou texto confirma o marcador externo
  antes de remover o registro e seus dependentes pessoais; exclusão de item remove contextos,
  entradas de listas, cartão e eventos. Excluir um registro de material remove contextos ligados
  a ele e desvincula sessões históricas, preservando o tempo efetivo já registrado.
  O painel é recalculado dos registros restantes. Correção de texto cria nova versão; a
  exportação JSON inclui dados de conta e estudo, sem segredos de autenticação.
- Falha ao gravar marcador impede a exclusão. Falha na remoção após marcador mantém uma
  solicitação pendente para repetição idempotente; a interface não informa sucesso até o banco
  confirmar. A restauração também aplica marcadores pendentes, em ordem de dependência.
- Metadados de auditoria de IA expiram em 30 dias, salvo obrigação de retenção documentada.
  Sessões de autenticação expiram segundo configuração do Better Auth e são limpas periodicamente.
- Backup pago mantém janela de recuperação definida pelo provedor; a política deve informar que
  cópias podem persistir até expirar essa janela. Toda restauração compara contas restauradas
  com os marcadores externos e reaplica exclusões de conta e seletivas posteriores ao ponto
  restaurado antes de reabrir acesso; a simulação deve usar backup anterior a uma exclusão
  confirmada de cada escopo.
- Prazo e base legal finais são gate de liberação, a aprovar no inventário de dados. Este modelo
  não presume que a escolha técnica, por si, cumpra a LGPD.

## Índices e integridade

- Índices por dono e tempo: `study_session(user_id, started_at)`,
  `review_card(user_id, due_at)`, `learner_material(user_id, created_at)` e
  `ai_request_audit(user_id, created_at)`. Para cursores estáveis, incluir `id` no índice de
  `learner_material`, criar `study_item(user_id, created_at, id)`,
  `item_context(user_id, study_item_id, created_at, id)` e
  `review_event(user_id, reviewed_at, id)`.
- Chaves estrangeiras com exclusão em cascata apenas para dados pessoais dependentes; catálogo
  referenciado usa restrição ou marcação de indisponibilidade, para preservar histórico.
- `CHECK` no banco para duração/tempo não negativos, enums e estados válidos. Toda mutação
  valida identidade do dono no servidor e usa transação para mudanças relacionadas.
- Paginação por cursor em listas e histórico; limites de tamanho no contrato previnem abuso.
