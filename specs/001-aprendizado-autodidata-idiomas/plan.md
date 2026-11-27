# Implementation Plan: MVP de Aprendizado Autodidata de Idiomas

**Branch**: `001-aprendizado-autodidata-idiomas` (identificador Spec Kit; Git ainda não iniciado) | **Date**: 2026-11-26 | **Spec**: [spec.md](spec.md)

**Input**: Especificação, cinco esclarecimentos e refinamentos de análise em `spec.md`; constituição v1.0.0.

## Summary

Construir uma aplicação web móvel em um monólito modular. A UI e a API compartilham um serviço
Next.js/TypeScript; PostgreSQL persiste identidade, perfil, sessões de estudo, conteúdo, itens,
revisões e cotas. A recomendação de atividades é determinística e executada quando o estudante
inicia uma janela ou sessão espontânea. IA é opcional e limitada a explicações e sugestões para
textos, atrás de um adaptador com orçamento. O primeiro lançamento usa português para interface
e apoio, inglês como idioma-alvo e catálogo curado nos quatro níveis definidos na especificação.
O perfil não coleta idioma nativo. O primeiro estudo pode usar uma instrução fixa de escrita,
sem depender do catálogo ou da IA.
A pesquisa comparativa está em [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.x; Node.js 24 LTS; versões exatas fixadas no lockfile ao iniciar código.

**Primary Dependencies**: Next.js App Router, React, Better Auth, Drizzle ORM, Zod; SDK de IA
apenas dentro do adaptador, cliente de email apenas no módulo de notificações.

**Storage**: PostgreSQL gerenciado; armazenamento de objetos isolado e de acesso restrito apenas
para o registro de exclusões necessário à restauração. Sem cache, fila, motor de busca ou
armazenamento de gravações na primeira versão. Gravação de voz para comparação, quando presente,
fica no dispositivo e não é enviada ao servidor.

**Testing**: Vitest para regras e contratos, testes de integração com PostgreSQL isolado,
Playwright para fluxos móveis e acessibilidade básica; testes de segurança para validação,
autorização, sessão, CSRF, limites e segredos.

**Target Platform**: navegadores móveis modernos e desktop; serviço Node em contêiner ou
runtime Node gerenciado. Rede online necessária para dados sincronizados; falhas não podem causar
perda silenciosa de texto.

**Project Type**: aplicação web responsiva com UI e API JSON no mesmo monólito.

**Performance Goals**: p95 abaixo de 1 s para leitura e mutação comuns sob carga inicial de
50 usuários simultâneos, excluindo rede do usuário e chamadas de IA; interação de sugestão
concluída em até 2 s na mesma carga. IA com timeout de 12 s e retorno de falha amigável.

**Constraints**: primeiro lançamento com um par de idiomas; nenhuma chamada de IA para
recomendação; sem segredo no cliente; 10 solicitações de IA por usuário/dia e orçamento inicial
de US$ 25/mês como limites configuráveis conservadores, sujeitos a medição antes da abertura.

**Scale/Scope**: hipótese inicial de até 1.000 usuários ativos mensais, catálogo curado com o
mínimo por nível de `spec.md` e uma instância web; medir antes de dimensionar. Sem promessa de
disponibilidade offline.

## Constitution Check

*GATE: verificado antes da pesquisa e novamente após o desenho da fase 1.*

| Princípio | Decisão e evidência exigida | Estado pós-desenho |
|---|---|---|
| I. Security-first | Autenticação verificada em cada operação, validação Zod no servidor, autorização por `user_id`, proteção de origem, rate limiting persistente, nenhum segredo no cliente. Testes de abuso e acesso cruzado em [security.md](security.md). | Passa no desenho |
| II. Arquitetura e escalabilidade | Um serviço, módulos por domínio, contratos e Postgres padrão; sem microserviços, Redis ou fila antes de necessidade medida. | Passa no desenho |
| III. Qualidade e documentação | Migrações versionadas, contratos em `contracts/`, testes unitários, integração, E2E e segurança; README e instruções serão tarefas de implementação. | Passa no desenho |
| IV. Privacidade | Inventário, minimização, TLS, proteção em repouso, acesso/correção/exclusão seletiva, registro externo de exclusões para restauração, logs sem conteúdo e revisão do fornecedor de IA antes de produção. | Passa no desenho; aprovação de política é gate de produção |
| V. Deploy e produção | Dev/teste/produção separados, CI com testes e varreduras, banco pago com backup, bloqueio de achados críticos e rollback. | Passa no desenho; execução é gate de produção |
| VI. MVP | Um idioma-alvo, catálogo curado, sem IA para planejamento, sem recursos sociais ou avaliação sofisticada. | Passa no desenho |

Nenhuma violação da constituição é necessária. Aprovação de privacidade, catálogo licenciado,
backup restaurável e limites de custo são gates de liberação, detalhados em `security.md` e
`quickstart.md`.

## Arquitetura e fluxo de dados

```text
Navegador móvel/desktop
   │ HTTPS; cookie de sessão HttpOnly
   ▼
Next.js monólito (UI + /api/v1 + /api/auth)
   ├── Auth: Better Auth + autorização por recurso
   ├── Estudo: perfil, janelas, sugestões, sessões
   ├── Conteúdo: catálogo, materiais, vocabulário/chunks
   ├── Revisão: cartões e agendamento
   ├── Produção: escrita, shadowing e histórico
   ├── Progresso: agregação de sessões/revisões
   ├── IA: cota → adaptador
   │
   ├── PostgreSQL gerenciado (rede privada)
   ├── Registro de exclusões em objeto privado fora do backup do banco
   ├── Email transacional (verificação/reset)
   └── API de IA (somente servidor, quando solicitada)
```

Cada módulo expõe serviços internos e tipos explícitos. Rotas chamam validação, autenticação,
autorização e serviço do domínio; não fazem SQL direto. Interfaces de persistência só são
introduzidas onde houver necessidade de teste ou troca real, especialmente IA e email. Material
externo é metadado/link, sem proxy ou scraping. Áudio de shadowing usa arquivo próprio/licenciado
ou link com permissão, e a gravação local não vira dado pessoal de servidor no MVP.

## Refinamentos e trade-offs da análise

- **Idioma**: português é idioma de interface e apoio; inglês é o único alvo. Não coletar idioma
  nativo evita confundir idioma de apoio com um dado pessoal não necessário. Futuro suporte a
  outros pares exigirá evolução do perfil e dos filtros, sem presumir que todo usuário é nativo
  de português.
- **Primeira atividade**: US1 oferece uma instrução fixa curta de escrita ligada ao interesse
  declarado e registra apenas a sessão. Isso torna US1 testável sem catálogo; salvamento de
  textos e versões continua em US4.
- **Privacidade**: usar operações existentes para correção e exclusão por recurso, mais exportação
  JSON da conta e do estudo após reautenticação. O registro mínimo de exclusões de conta e de
  recursos fica em objeto privado fora da janela de restauração do banco, com identificadores
  pseudonimizados e sem texto de estudo. É uma dependência operacional adicional justificada
  para impedir reaparecimento de dados excluídos após restaurar backup. Prazo, acesso e
  fornecedor exigem aprovação antes de dados reais.
- **Leitura e revisão**: perguntas genéricas opcionais dependem de 2 minutos restantes, evitando
  curadoria de perguntas por texto no MVP. Revisões usam ordenação determinística por vencimento,
  avaliação e antiguidade, sem motor adaptativo adicional.
- **Escrita**: chave de idempotência persistida para criação de texto e de versão evita duplicar
  registros quando a conexão falha; a mesma chave retorna o resultado já gravado.

## Estratégia de implementação

1. **Fundação**: projeto Node/Next, banco local, migrações, autenticação verificada, email de
   conta, validação e CI. Nenhuma área com dados pessoais antes de autorização testada.
2. **Primeiro ciclo P1**: perfil → janela ou duração espontânea → sugestão determinística →
   exercício curto com instrução fixa ou material → sessão → item salvo → cartão → revisão.
   Medir os critérios SC-001 a SC-003.
3. **Quatro habilidades P2**: leitura e escuta com registro; escrita com versões; shadowing com
   áudio licenciado e gravação local opcional; sugestões cruzadas de itens salvos. Publicar o
   mínimo de textos, escuta, links, trechos de shadowing, palavras e chunks para cada um dos
   quatro níveis somente após comprovar origem, acesso e direito de uso.
4. **IA e painel P2**: adaptador, limites atômicos, explicações e revisão de texto, alternativa
   manual; agregação de progresso com tempo efetivo, sem penalidades.
5. **Preparação de produção**: inventário de dados, aviso, revisão de fornecedores/licenças,
   restore testado, testes de carga e segurança, orçamento medido e critérios de aceitação.

Não há implementação de código nesta fase. As etapas acima orientam `$speckit-tasks`.

## Diretrizes de implementação

- Manter páginas e rotas finas: cada entrada valida dados e sessão, chama o serviço do módulo
  e transforma o resultado em resposta. Regras de revisão, recomendação e cota ficam fora da UI.
- Derivar tipos de entrada e saída dos esquemas validados; não confiar em tipos TypeScript para
  validar dados recebidos. Rejeitar campos desconhecidos e limitar tamanho antes de chamar IA.
- Fazer consultas pessoais sempre com identificador da sessão e do recurso na mesma condição;
  nunca buscar por ID e checar posse apenas depois. Usar transações para revisão e reserva de IA.
- Reautenticar antes da exportação integral e exclusão da conta; responder sem cache e sem logs
  de conteúdo. Correção/exclusão de sessão recalcula painel; exclusão de item remove contextos,
  listas e revisões dependentes. A chave idempotente de escrita é única por usuário/operação.
- Versionar migrações SQL revisadas; executar em teste antes de produção e planejar expansão
  compatível antes de remoção de coluna. Não usar sincronização automática de esquema em produção.
- Manter o algoritmo de sugestões determinístico e testável com casos de 5, 10 e 20 minutos,
  restrições de capacidade, falta de conteúdo e revisões vencidas. Registrar motivo da sugestão.
  Em sessão espontânea que informa apenas duração, usar padrão silencioso (sem áudio ou fala)
  até a pessoa indicar outras capacidades; isso evita sugerir atividade impraticável em público.
- Usar componentes acessíveis e HTML semântico; testar largura móvel, teclado e alternativa ao
  áudio. Evitar baixar conteúdo externo no servidor e não armazenar gravação local por padrão.
- Encapsular IA e email por interfaces pequenas, sem espalhar SDKs pelos módulos. Uma troca de
  provedor deve preservar contrato interno e testes de falha/cota.
- Definir limites configuráveis em um único módulo, com valores conservadores e telemetria
  agregada. Expor saldo diário de IA; quando a cota individual, o orçamento global ou o provedor
  impedir nova chamada, devolver motivo claro e data de renovação individual quando aplicável.
  Não adicionar cache, fila ou serviço de busca até medir um gargalo real.
- Tratar fontes de conteúdo como dados curados: origem, licença, data de revisão e
  disponibilidade precisam acompanhar cada publicação.
- Usar unicidade no banco para item por conta, tipo e expressão normalizada. Material pessoal,
  item e contexto guardam resultado de pedido idempotente na mesma transação. Listas pessoais
  de materiais/contextos e histórico de revisões usam cursor estável e filtro por proprietário
  na consulta, inclusive quando houver filtro por cartão.
- Registrar cada exclusão fora do backup antes de apagar conta ou recurso no banco. Ao restaurar,
  reaplicar as exclusões antes de reabrir acesso; testar com backup anterior a cada escopo. Se a
  gravação externa falhar, não excluir; se a remoção no banco falhar após o marcador, manter a
  solicitação pendente para repetição idempotente e não declarar conclusão ao estudante.

## Segurança, privacidade e operação

O documento [security.md](security.md) define limites de confiança, ameaças, autenticação,
autorização, validação, rate limiting, segredos, IA, retenção, backup e gates de produção.
Métricas operacionais mínimas: erro por rota, latência p95, falhas de login, bloqueios 429,
uso de banco, fila de revisões vencidas, falhas/latência/custo de IA. Logs estruturados usam
identificador de requisição e código de erro, sem texto do estudante, token ou segredo.

## Project Structure

### Documentation (this feature)

```text
specs/001-aprendizado-autodidata-idiomas/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── security.md
├── quickstart.md
├── checklists/requirements.md
└── contracts/openapi.yaml
```

### Source Code (repository root; estrutura planejada, ainda não criada)

```text
src/
├── app/                     # páginas e rotas Next.js, sem regra de negócio
├── modules/
│   ├── auth/                # integração Better Auth e identidade
│   ├── profile/             # perfil e janelas
│   ├── study/               # sugestões e sessões
│   ├── content/             # materiais, itens e chunks
│   ├── review/              # cartões e agenda de revisão
│   ├── practice/            # leitura, escuta, fala e escrita
│   ├── progress/            # agregações do painel
│   └── ai/                  # contrato de provedor e orçamento
├── db/                      # esquema, conexões e migrações
└── shared/                  # validação, erros, autorização e UI compartilhada
tests/
├── unit/
├── integration/
├── security/
└── e2e/
```

**Structure Decision**: uma aplicação e um banco, módulos por capacidade do produto. O contrato
HTTP é versionado em `/api/v1`; a autenticação usa rotas próprias do Better Auth. O frontend
consome os mesmos serviços por rotas protegidas, preservando limite claro para futuro cliente
móvel. Ver [data-model.md](data-model.md) e [contracts/openapi.yaml](contracts/openapi.yaml).

## Complexity Tracking

Nenhuma exceção constitucional. A autenticação e a IA são dependências justificadas por
requisitos explícitos; não há serviço adicional para cache, filas ou busca no MVP. O único
armazenamento adicional guarda marcadores mínimos de exclusão fora do backup do banco, exigido
para que uma restauração não reintroduza dados apagados.
