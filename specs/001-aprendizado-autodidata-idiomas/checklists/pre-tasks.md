# Pre-Tasks Checklist: MVP de Aprendizado Autodidata de Idiomas

**Purpose**: Revisar a qualidade e a completude dos requisitos antes de gerar tarefas.
**Created**: 2026-11-26
**Feature**: [spec.md](../spec.md)

**Note**: Esta checklist avalia o que está escrito nos requisitos, não o funcionamento do produto.
**Review Ownership**: A revisão pertence a quem aprova os requisitos. Marque `[x]` somente após
concluir que o critério de qualidade está satisfeito.
**Marker Semantics**: `[x]` indica aprovação do requisito escrito; não indica implementação.

## Completude do MVP

- [ ] CHK001 O ciclo mínimo de valor — perfil, sugestão, estudo, item salvo, revisão e progresso — está definido como critério explícito de liberação? [Completeness, Spec §Visão; §Escopo]
- [ ] CHK002 O catálogo mínimo de inglês por nível, formato e habilidade está quantificado para permitir planejamento e aceitação? [Gap, Spec §Decisões ainda abertas]
- [ ] CHK003 Os requisitos distinguem o que é indispensável no lançamento das partes opcionais de cada área P2, especialmente gravação, transcrição e IA? [Clarity, Spec §User Story 4; §FR-022; §FR-025]
- [ ] CHK004 As exclusões do MVP estão consistentes entre a especificação e o plano, sem trazer geração de exercícios ou rotina por IA para o primeiro lançamento? [Consistency, Spec §FR-025; §Escopo; Plan §Summary]
- [ ] CHK005 Os requisitos definem como listas pessoais, marcação de itens conhecidos e registro de materiais externos entram no ciclo principal ou se podem ficar para etapa posterior? [Completeness, Spec §FR-009; §FR-012]

## Clareza da rotina e dos fluxos de aprendizagem

- [ ] CHK006 O significado de contexto e das quatro capacidades de cada janela está claro para todos os tipos de atividade recomendada? [Clarity, Spec §FR-003; §BR-002]
- [ ] CHK007 O comportamento de uma sessão espontânea que informa apenas duração está descrito na especificação, inclusive o padrão seguro para áudio e fala adotado no plano? [Gap, Spec §FR-004; Plan §Diretrizes de implementação]
- [ ] CHK008 Os critérios de escolha e ordenação das sugestões são específicos o bastante para distinguir nível, interesse, revisão pendente e variedade sem depender da IA? [Ambiguity, Spec §FR-005; Research §Conteúdo e experiência de estudo]
- [ ] CHK009 A regra de sugestão quando não existe material compatível com tempo e capacidades está definida sem contradizer a proibição de atribuir agenda antecipada? [Coverage, Spec §Edge Cases; §FR-005]
- [ ] CHK010 O fluxo de salvar uma palavra ou chunk da leitura ou escuta e sugerir seu uso em fala e escrita define quando e em que contexto a sugestão aparece? [Clarity, Spec §User Story 4; §FR-020 a FR-023]
- [ ] CHK011 Os requisitos especificam como uma atividade que aborda mais de uma habilidade conta tempo e progresso sem duplicação? [Gap, Spec §FR-024; §FR-028]
- [ ] CHK012 As regras de revisão manual, item duplicado, item conhecido e cartão suspenso são consistentes com o agendamento e com a contagem de pendências? [Consistency, Spec §FR-012; §FR-015 a FR-018; §BR-005]
- [ ] CHK013 A expressão “maior necessidade de revisão” possui uma ordem observável para itens vencidos, difíceis e recém-criados? [Ambiguity, Spec §FR-017]

## Segurança e controle de acesso

- [ ] CHK014 Os requisitos identificam quais dados e operações exigem autenticação, reautenticação e autorização por proprietário? [Completeness, Spec §FR-001; §FR-029; §FR-030; Security §Autenticação]
- [ ] CHK015 As regras de cadastro, verificação de email, recuperação de senha e revogação de sessão do plano estão refletidas em critérios de aceitação rastreáveis? [Gap, Spec §FR-001; Plan §Technical Context]
- [ ] CHK016 Os limites de tamanho, formato e frequência das entradas sensíveis são especificados em algum artefato rastreável para testes de abuso? [Clarity, Spec §FR-030; Contracts §schemas]
- [ ] CHK017 Os requisitos definem resposta segura para acesso a recurso alheio, sessão expirada, CSRF, abuso e erro interno sem revelar detalhes? [Coverage, Spec §Edge Cases; Security §Limites de confiança]
- [ ] CHK018 O papel administrativo necessário para publicar catálogo e sua separação dos dados do estudante estão previstos nos requisitos? [Gap, Spec §FR-008 a FR-014; Security §Autenticação]

## Privacidade e conteúdo

- [ ] CHK019 O inventário de dados tem finalidade, base legal, acesso, prazo de retenção e exclusão aprovados para cada categoria antes de coletar dados reais? [Gap, Spec §FR-029; §Decisões ainda abertas; Security §Privacidade]
- [ ] CHK020 O que ocorre com textos, registros de estudo e metadados de IA ao excluir conta está descrito de modo compatível com backup e restauração? [Coverage, Spec §FR-029; Data Model §Exclusão]
- [ ] CHK021 O envio de dúvidas e textos à IA exige informação clara ao estudante e limita exatamente os dados compartilhados? [Completeness, Spec §FR-025 a FR-027; Security §IA]
- [ ] CHK022 Fontes, licenças e condições de reprodução de texto, áudio, transcrição e exemplos estão definidas como critério de publicação do catálogo? [Gap, Spec §BR-006; §Decisões ainda abertas]
- [ ] CHK023 A distinção entre link externo, trecho salvo pelo estudante e conteúdo reproduzido pelo aplicativo evita requisitos incompatíveis com direitos de terceiros? [Consistency, Spec §FR-008 a FR-010; §BR-006]

## IA e sustentabilidade de custo

- [ ] CHK024 Os limites de IA por pessoa e por mês definidos no plano estão explicitamente ligados ao comportamento de produto quando a cota acaba? [Gap, Spec §FR-027; Plan §Technical Context]
- [ ] CHK025 A especificação deixa claro que explicação e melhoria de texto são as únicas tarefas de IA do lançamento e que recomendações de estudo seguem funcionando sem ela? [Consistency, Spec §FR-005; §FR-025; §Escopo]
- [ ] CHK026 Os critérios de aceitação distinguem indisponibilidade, timeout, resposta incerta e cota esgotada, preservando o trabalho do estudante? [Coverage, Spec §User Story 5; §Edge Cases]
- [ ] CHK027 A qualidade mínima de explicações e sugestões de escrita é observável além da presença de uma resposta, incluindo possibilidade de ignorar ou corrigir feedback inadequado? [Measurability, Spec §FR-025; §FR-026]

## Critérios de aceitação e casos de borda

- [ ] CHK028 Cada requisito funcional possui cenário de aceitação ou critério transversal específico o bastante para decidir aprovado/reprovado? [Traceability, Spec §FR-001 a FR-031; §Critérios de aceitação transversais]
- [ ] CHK029 As metas SC-001, SC-003 e SC-007 definem amostra, procedimento e condições de medição para evitar interpretações diferentes da mesma taxa? [Gap, Spec §Success Criteria]
- [ ] CHK030 A meta SC-004 estabelece o que constitui atividade concluída em cada uma das quatro habilidades? [Clarity, Spec §SC-004; §FR-019 a FR-024]
- [ ] CHK031 Há requisitos para estados vazios, carregamento, falha parcial de salvamento e retomada depois de conexão instável, especialmente em escrita? [Coverage, Spec §Edge Cases; §FR-023]
- [ ] CHK032 A especificação distingue revisão manual de revisão vencida em métricas, histórico e próxima data? [Clarity, Spec §FR-017; §FR-018; §SC-006]
- [ ] CHK033 Os requisitos de acessibilidade móvel cobrem leitura, áudio, gravação opcional, cartões e escrita com alternativa equivalente? [Coverage, Spec §FR-031; §User Story 4]
- [ ] CHK034 As premissas de catálogo pequeno, conexão online e gravação apenas local estão consistentes entre especificação, plano e roteiro de validação? [Assumption, Spec §Assumptions; Plan §Technical Context; Quickstart §Pré-requisitos]

## Notes

- Lacunas com maior potencial de alterar tarefas: CHK002 (catálogo mínimo), CHK019 (retenção e
  base legal), CHK022 (licenças), CHK024 (limites de IA como regra de produto) e CHK029 (método
  de medição das metas). CHK007 aponta um padrão definido no plano que ainda não aparece na
  especificação funcional.
- Os itens permanecem sem marcação. Uma checklist anterior, `requirements.md`, segue seu ciclo
  próprio mantido por `$speckit-specify` e `$speckit-clarify`.
- `$speckit-implement` lê o estado das caixas e não deve alterar suas marcações.
