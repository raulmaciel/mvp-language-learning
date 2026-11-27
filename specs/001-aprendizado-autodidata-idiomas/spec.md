# Feature Specification: MVP de Aprendizado Autodidata de Idiomas

**Feature Branch**: não criada (nenhum hook de Git configurado)
**Created**: 2026-11-25
**Status**: Draft
**Input**: Descrição do MVP fornecida no anexo do usuário em 2026-11-25.

## Visão e objetivos do produto

A plataforma ajuda pessoas a organizar, executar e acompanhar o estudo independente de um
idioma a partir de seus interesses e das janelas de tempo que realmente possuem. A experiência
é um assistente de aprendizagem, sem sequência obrigatória de lições. O MVP deve permitir um
ciclo completo: conhecer o estudante, sugerir uma atividade viável, estudar, salvar descobertas,
revisar e observar o progresso. Conteúdos e exemplos devem ser gratuitos ou legalmente acessíveis.
Os princípios pedagógicos citados pelo usuário servem de inspiração; nenhum conteúdo proprietário
do livro *How to Learn a Foreign Language* ou do curso Autodidata Fluente será reproduzido.

## Clarifications

### Session 2026-11-25

- Q: Qual par de idiomas o primeiro lançamento do MVP deve atender? → A: Interface e apoio em português; idioma-alvo de estudo: inglês.
- Q: Como as janelas de tempo cadastradas devem virar atividades de estudo? → A: Ao iniciar uma janela ou sessão espontânea, o app sugere atividades para a pessoa escolher; não monta agenda diária antecipada.
- Q: No MVP, como uma palavra ou expressão descoberta em leitura ou escuta deve chegar às atividades de escrita e fala? → A: O app sugere práticas de escrita e fala com itens salvos; a pessoa decide se quer fazê-las.
- Q: Quais funções da IA precisam estar disponíveis no primeiro lançamento do MVP? → A: Explicações de vocabulário, chunks e gramática, além de sugestões para melhorar textos.

### Session 2026-11-26

- Q: Para quais níveis o primeiro lançamento deve ter um catálogo curado de inglês? → A: Iniciante, básico, intermediário e avançado.

## Personas e necessidades

- **Pessoa com tempo fragmentado**: tem pausas de 5 a 20 minutos e precisa de uma atividade
  que caiba no momento, com retomada após interrupções.
- **Pessoa com interesses específicos**: deseja consumir materiais sobre seus assuntos
  preferidos, compatíveis com seu nível e objetivos.
- **Pessoa autodidata que quer praticar**: precisa alternar input, vocabulário, revisão e
  produção nas quatro habilidades, com orientação sem depender de aulas ao vivo.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Começar uma sessão viável (Priority: P1)

Como estudante, informo meu perfil e as janelas de tempo disponíveis para receber uma sugestão
de estudo que caiba no meu contexto, inclusive em uma sessão espontânea.

**Why this priority**: Entrega o primeiro valor do produto: transformar tempo real em estudo.
**Independent Test**: Uma pessoa nova conclui o perfil, informa uma janela curta e realiza um
exercício curto de escrita com instrução fixa, registrando a sessão sem depender do catálogo,
da área de escrita com versões ou da IA.

**Acceptance Scenarios**:

1. **Given** perfil ainda não preenchido, **When** a pessoa informa nível autodeclarado, objetivo
   e ao menos um interesse, **Then** vê português como idioma de apoio e inglês como alvo; o
   perfil personaliza sugestões e pode ser editado posteriormente, sem pedir idioma nativo.
2. **Given** uma janela de 5 minutos em que não se pode falar nem ler, **When** a pessoa pede
   uma sugestão, **Then** recebe apenas atividades que cabem no tempo e nas capacidades
   declaradas, com duração e habilidade indicadas; nenhuma atividade é atribuída à janela antes
   de a pessoa iniciá-la.
3. **Given** uma sessão espontânea, **When** a pessoa informa apenas o tempo disponível,
   **Then** recebe sugestões silenciosas de leitura, escrita ou revisão, sem áudio nem fala e
   sem precisar cadastrar uma recorrência; pode liberar outras capacidades se desejar.
4. **Given** uma sessão interrompida, **When** a pessoa retorna, **Then** consegue retomá-la ou
   encerrá-la sem punição por tempo não realizado; a retomada preserva o tempo já registrado na
   mesma sessão, e uma sessão concluída não pode ser retomada.
5. **Given** perfil válido e capacidade de escrever em uma janela curta, **When** a pessoa
   escolhe o exercício inicial, **Then** vê uma instrução fixa ligada ao interesse informado,
   realiza a tentativa e registra o tempo efetivo; salvar versões do texto fica para a área de
   writing.

---

### User Story 2 - Consumir conteúdo e guardar descobertas (Priority: P1)

Como estudante, encontro um texto ou material de escuta adequado, registro o que consumi e
salvo palavras ou chunks relevantes para estudar depois.

**Why this priority**: Conecta input frequente à aquisição de vocabulário pessoal.
**Independent Test**: A pessoa encontra um material, registra a leitura ou escuta e salva um item
com contexto, sem depender da IA.

**Acceptance Scenarios**:

1. **Given** nível e interesses informados, **When** a pessoa filtra recomendações, **Then** vê
   materiais por tema, formato, nível e tempo estimado, com indicação de acesso e fonte.
2. **Given** um texto interno ou material externo, **When** a pessoa registra a atividade,
   **Then** pode marcar conclusão, interesse, compreensão e dificuldade percebida.
3. **Given** uma palavra ou expressão encontrada, **When** a pessoa a salva, **Then** o item
   mantém idioma, significado ou explicação, exemplo e contexto de origem quando disponíveis.
4. **Given** um item próprio salvo, **When** a pessoa corrige seu conteúdo ou o marca como
   conhecido/desconhecido, **Then** a alteração fica visível sem mudar silenciosamente a agenda
   de revisão; ao excluir o item, seus contextos e cartões dependentes também são excluídos.
5. **Given** um material pessoal registrado, **When** a pessoa retorna à área de conteúdo,
   **Then** encontra seus registros em lista paginada, sem ver registros de outra pessoa.
6. **Given** uma palavra ou chunk já salvo, **When** a pessoa o encontra em outro material,
   **Then** reutiliza o mesmo item e pode acrescentar e consultar o novo contexto; repetir o
   mesmo pedido não cria outro item nem duplica o contexto.

---

### User Story 3 - Revisar vocabulário e chunks (Priority: P1)

Como estudante, reviso itens salvos em poucos minutos e avalio minha lembrança para receber
novas revisões em datas posteriores.

**Why this priority**: Reforça retenção e dá continuidade ao estudo entre sessões curtas.
**Independent Test**: Um item salvo vira cartão, pode ser avaliado e reaparece como pendente na
data agendada; a revisão manual também funciona.

**Acceptance Scenarios**:

1. **Given** um item salvo, **When** a pessoa o adiciona à revisão, **Then** o cartão apresenta
   frente, resposta e contexto sem perder a distinção entre palavra e chunk.
2. **Given** uma revisão pendente, **When** a pessoa responde com uma classificação equivalente
   a novamente, difícil, bom ou fácil, **Then** o próximo prazo muda conforme o desempenho e
   fica visível para a pessoa.
3. **Given** nenhuma revisão pendente, **When** a pessoa escolhe revisão manual, **Then** pode
   praticar um item sem alterar indevidamente a agenda de revisões futuras.
4. **Given** respostas de revisão anteriores, **When** a pessoa consulta o histórico paginado,
   **Then** vê data, avaliação, vencimento anterior e próximo vencimento, inclusive a distinção
   entre revisão manual e vencida; não vê eventos de outra pessoa.

---

### User Story 4 - Praticar as quatro habilidades (Priority: P2)

Como estudante, escolho atividades básicas de reading, listening, speaking e writing adequadas
ao meu contexto e registro o que pratiquei.

**Why this priority**: Completa o ciclo de aprendizagem sem exigir avaliação sofisticada.
**Independent Test**: Cada uma das quatro áreas permite realizar e registrar uma atividade
própria; speaking inclui shadowing básico e writing permite salvar e reescrever texto.

**Acceptance Scenarios**:

1. **Given** uma leitura curta, **When** a pessoa conclui a atividade, **Then** pode registrar
   compreensão e salvar palavras ou expressões encontradas; se restarem pelo menos 2 minutos,
   vê perguntas genéricas e opcionais sobre ideia principal e palavra nova.
2. **Given** um áudio ou vídeo acessível, **When** a pessoa pratica listening, **Then** pode
   repetir o material e registrar compreensão e dificuldade.
3. **Given** um trecho com áudio de referência, **When** a pessoa inicia shadowing, **Then** pode
   ouvir, repetir quantas vezes quiser e registrar a prática; gravação e comparação da própria
   voz só aparecem quando o recurso estiver disponível e autorizado.
4. **Given** um desafio de escrita, **When** a pessoa salva sua resposta, **Then** pode consultar
   versões anteriores e reescrever sem perder o original.
5. **Given** palavras ou chunks salvos durante leitura ou escuta, **When** a pessoa abre uma
   sessão de escrita ou fala, **Then** vê sugestões de prática com esses itens e pode ignorá-las
   sem criar tarefas obrigatórias.

---

### User Story 5 - Receber ajuda opcional da IA (Priority: P2)

Como estudante, peço explicações de vocabulário, chunks e gramática ou sugestões de melhoria
para um texto, mantendo o controle sobre o que aceitar.

**Why this priority**: A orientação pontual amplia autonomia sem tornar o estudo dependente da IA.
**Independent Test**: A pessoa conclui uma tarefa com ajuda da IA; se a IA falhar ou atingir um
limite, a mesma área continua utilizável sem essa ajuda.

**Acceptance Scenarios**:

1. **Given** uma dúvida de vocabulário, chunk ou gramática, **When** a pessoa pede ajuda,
   **Then** recebe explicação contextual e aviso de incerteza quando couber.
2. **Given** um texto próprio salvo, **When** a pessoa pede revisão, **Then** vê sugestões
   explicadas e consegue reescrever mantendo o texto original.
3. **Given** IA indisponível, cota diária individual esgotada ou orçamento global mensal
   atingido, **When** a pessoa solicita ajuda, **Then** vê o motivo e, quando aplicável, quando
   poderá tentar novamente; pode continuar a atividade manualmente, sem perder seu trabalho.

---

### User Story 6 - Ajustar rotina e acompanhar progresso (Priority: P2)

Como estudante, acompanho sessões, habilidades e revisões para ajustar preferências e janelas
de estudo às minhas prioridades e disponibilidade.

**Why this priority**: Ajuda a manter consistência e testar se a rotina serve à vida real.
**Independent Test**: Depois de registrar sessões, a pessoa vê um resumo correto e modifica
uma janela ou sugestão de rotina sem perder o histórico.

**Acceptance Scenarios**:

1. **Given** sessões concluídas, **When** a pessoa abre o painel, **Then** vê tempo diário e
   semanal, tempo por habilidade, atividades, itens em estudo e revisões pendentes.
2. **Given** mudança de disponibilidade ou interesses, **When** a pessoa edita o perfil ou
   janelas, **Then** sugestões futuras refletem a alteração sem reescrever sessões passadas.
3. **Given** dias sem estudo, **When** a pessoa retorna, **Then** pode iniciar uma sessão e rever
   pendências sem mensagens punitivas nem promessa de fluência por contagem de tempo.

### Fluxos principais da experiência

1. **Primeiro acesso**: criar acesso protegido → informar perfil → cadastrar janelas opcionais
   → receber sugestão inicial → iniciar sessão.
2. **Sessão por janela ou espontânea**: iniciar janela ou informar tempo → ver opções
   compatíveis → estudar → registrar conclusão ou interrupção → consultar próximo passo.
3. **Input para revisão**: descobrir conteúdo → consumir e avaliar → salvar palavra ou chunk com
   contexto → criar cartão → revisar na data sugerida ou manualmente.
4. **Produção com apoio**: receber sugestão opcional com itens salvos → escrever ou praticar fala
   → registrar tentativa → solicitar ajuda opcional → avaliar sugestão → reescrever ou repetir.

### Critérios de aceitação transversais

1. **Perfil e dados (FR-001, FR-002, FR-029)**: uma pessoa autenticada consulta, corrige e
   solicita exclusão apenas dos próprios dados; campos opcionais não impedem começar o estudo.
2. **Rotina (FR-003 a FR-007)**: criar, alterar e remover janelas muda sugestões futuras; uma
   sessão espontânea funciona sem janela salva; sessões interrompidas preservam o tempo efetivo.
3. **Conteúdo (FR-008 a FR-014)**: filtros retornam somente materiais que atendem às condições
   selecionadas; cada recomendação mostra origem e acesso; itens salvos preservam contexto;
   materiais indisponíveis ou não autorizados não são apresentados como consumíveis no app.
4. **Revisão (FR-015 a FR-018)**: um cartão pode ser avaliado em quatro níveis, a próxima data
   fica visível e avaliação de menor lembrança nunca gera intervalo maior; revisão manual não
   remove pendência sem aviso.
5. **Habilidades (FR-019 a FR-024)**: cada área permite concluir uma atividade e registrar
   tempo e percepção; escrita e fala sugerem uso opcional de itens salvos; transcrição, gravação
   e avaliação só aparecem quando cabíveis.
6. **IA (FR-025 a FR-027)**: uma sugestão é apresentada como proposta editável; falha ou cota
   esgotada não apaga texto nem bloqueia atividade essencial.
7. **Painel (FR-028)**: totais por período e habilidade são recalculáveis a partir das sessões
   registradas e não incluem tempo não realizado.
8. **Proteção e acesso (FR-030, FR-031)**: operações com entrada inválida ou acesso a dados
   alheios são recusadas sem exposição de informações; os fluxos principais podem ser concluídos
   em tela pequena e com navegação por teclado.

### Edge Cases

- Perfil incompleto: permitir completar depois, explicando que sugestões serão menos precisas;
  não inventar nível ou objetivos que a pessoa não informou.
- Janela muito curta ou restrição de contexto sem atividade compatível: oferecer outra duração
  ou atividade simples disponível, sem sugerir falar onde isso foi marcado como impossível.
- Sessão espontânea apenas com duração: presumir que não se pode ouvir nem falar; permitir que
  a pessoa altere essas capacidades antes de escolher a atividade.
- Duração estimada diferente da real: registrar o tempo efetivamente informado ou medido; não
  contabilizar automaticamente o restante de uma sessão interrompida.
- Link removido, conteúdo pago ou indisponível: informar o problema e oferecer alternativa
  acessível; não apresentar transcrição sem autorização.
- Palavra ou chunk duplicado: reutilizar o item existente por tipo e expressão normalizada,
  preservar o significado já salvo e acrescentar contexto novo sem criar outro item ou revisão;
  pedido repetido com a mesma chave não duplica o contexto, e chave reutilizada com conteúdo
  diferente é recusada.
- Revisões vencidas por vários dias: manter itens acessíveis e redistribuir a fila sem punição.
- Falha de gravação, permissão de microfone negada ou ausência de áudio: permitir prática oral
  sem gravar ou escolher outra atividade.
- IA indisponível, resposta incerta ou correção inadequada: preservar o trabalho, informar
  limitações e permitir ignorar a sugestão.
- Falha de conexão durante edição: sinalizar o estado do salvamento e evitar perda silenciosa de
  texto ou registro duplicado; repetir o mesmo pedido de salvamento de versão não cria outra
  versão.
- Acesso a dados de outra pessoa, entrada inválida ou abuso: negar a operação sem expor dados ou
  detalhes internos, conforme a constituição.

## Requirements *(mandatory)*

### Functional Requirements

#### Perfil, rotina e planejamento

- **FR-001**: O sistema MUST permitir acesso individual protegido aos dados de estudo.
- **FR-002**: O sistema MUST exibir português como idioma fixo de interface e apoio e inglês
  como único idioma-alvo no primeiro lançamento, sem presumir nem coletar o idioma nativo da
  pessoa. MUST coletar e permitir editar nível autodeclarado, objetivos, interesses,
  preferências de conteúdo, experiência prévia e dificuldades percebidas nas quatro habilidades;
  campos opcionais MUST ser identificados.
- **FR-003**: O sistema MUST permitir criar, editar e remover múltiplas janelas de estudo com
  duração, recorrência opcional, contexto e possibilidade de ouvir, falar, ler e escrever.
- **FR-004**: O sistema MUST permitir iniciar sessão espontânea informando somente a duração.
  Nesse caso, MUST sugerir apenas atividades sem áudio ou fala até que a pessoa declare que
  pode ouvir ou falar naquele momento.
- **FR-005**: Ao iniciar uma janela ou sessão espontânea, o sistema MUST sugerir atividades para
  escolha da pessoa, compatíveis com duração, contexto, nível, interesses e revisões pendentes,
  mostrando duração estimada, habilidade e motivo da sugestão. MUST NOT atribuir atividades
  antecipadamente a uma agenda diária. Antes de existir conteúdo pessoal ou catálogo, MUST
  oferecer ao menos um exercício curto de escrita com instrução fixa ligada ao interesse
  informado, sem IA e sem exigir salvamento do texto.
- **FR-006**: O sistema MUST permitir escolher outra sugestão ou ajustar preferências para
  sugestões futuras e MUST preservar o histórico ao alterá-las.
- **FR-007**: O sistema MUST registrar conclusão, interrupção e tempo efetivo de cada sessão sem
  penalidade por ausência ou pausa. Uma sessão interrompida MUST poder ser retomada no mesmo
  registro, preservando o tempo acumulado; uma sessão concluída MUST NOT ser retomada. A pessoa
  MUST poder corrigir ou excluir os dados registrados de uma sessão própria.

#### Conteúdo, vocabulário e chunks

- **FR-008**: O sistema MUST oferecer recomendações de leitura, áudio e vídeo filtráveis por
  nível, tema, formato e duração, com fonte, condições de acesso e permissão de uso visíveis.
  O catálogo inicial MUST contemplar iniciante, básico, intermediário e avançado.
- **FR-009**: O sistema MUST permitir registrar materiais externos, listar registros pessoais
  com paginação e marcá-los como interessantes, difíceis ou concluídos, além de registrar
  compreensão percebida. Repetir a criação com a mesma chave de idempotência MUST retornar o
  registro já salvo, sem duplicá-lo.
- **FR-010**: O sistema MUST oferecer textos curtos dentro do aplicativo e MUST permitir salvar
  palavras e expressões deles com contexto de origem. Para o mesmo tipo e expressão normalizada
  da própria pessoa, MUST reutilizar um único item e permitir acrescentar e consultar vários
  contextos paginados; repetir um pedido com a mesma chave de idempotência MUST NOT duplicar
  item ou contexto, e chaves diferentes MUST NOT criar um segundo item equivalente.
- **FR-011**: O sistema MUST apresentar listas de vocabulário por frequência estimada, nível e
  contexto, com significado ou explicação e exemplo; a fonte da frequência MUST ser indicada.
- **FR-012**: O sistema MUST permitir marcar itens conhecidos ou desconhecidos, criar listas
  pessoais e acompanhar itens em estudo. A marcação MUST NOT alterar automaticamente o
  vencimento de um cartão; correção ou exclusão de item próprio MUST ser possível, e exclusão
  remove seus contextos e revisões dependentes.
- **FR-013**: O sistema MUST oferecer uma área de chunks com significado, função comunicativa,
  contexto, exemplos e áudio quando disponível, permitindo salvar e praticar seu uso.
- **FR-014**: Recomendações MUST considerar relevância pessoal além da frequência e MUST dar
  preferência a materiais gratuitos e legalmente acessíveis.

#### Revisão espaçada

- **FR-015**: O sistema MUST permitir criar cartões de revisão para palavras e chunks salvos,
  mostrando resposta, exemplo e contexto.
- **FR-016**: O sistema MUST aceitar ao menos quatro níveis ordenados de lembrança e agendar
  a próxima revisão de modo que menor lembrança resulte em prazo não maior que maior lembrança.
- **FR-017**: O sistema MUST mostrar itens pendentes, priorizar os mais necessitados e permitir
  sessões rápidas e revisão manual antes do vencimento. A fila de pendentes MUST ordenar por
  vencimento mais antigo, depois pela última avaliação (`again`, `hard`, sem avaliação, `good`,
  `easy`) e, em empate, pela criação mais antiga.
- **FR-018**: O sistema MUST mostrar a data prevista da próxima revisão e preservar histórico
  suficiente para explicar mudanças no agendamento. A pessoa MUST poder consultar seus eventos
  em lista paginada com data, avaliação, vencimento anterior e próximo vencimento, distinguindo
  revisão manual de revisão vencida.

#### Quatro habilidades

- **FR-019**: A área de reading MUST recomendar leituras, aceitar registro de leitura externa,
  registrar compreensão e dificuldade. Quando restarem pelo menos 2 minutos após uma leitura,
  MUST oferecer perguntas genéricas e opcionais sobre a ideia principal e uma palavra nova,
  sem exigir IA ou geração de perguntas específicas para o texto.
- **FR-020**: A área de listening MUST recomendar áudio ou vídeo, aceitar registro e repetição de
  escuta, registrar compreensão e dificuldade e mostrar transcrição apenas quando disponível e
  autorizada. MUST permitir salvar palavras e chunks identificados na escuta.
- **FR-021**: A área de speaking MUST oferecer shadowing básico com trecho curto, áudio de
  referência, repetição sem limite de tentativas e registro da prática. MUST sugerir prática
  opcional com palavras ou chunks salvos na leitura ou escuta.
- **FR-022**: Quando gravação for possível e autorizada, o sistema MUST permitir ouvir a própria
  voz; MUST NOT afirmar precisão de pronúncia sem mecanismo validado.
- **FR-023**: A área de writing MUST permitir texto livre e desafios contextualizados, salvar
  versões, sugerir prática opcional com vocabulário ou chunks salvos na leitura ou escuta e
  reescrever após feedback. Repetir um pedido de salvamento com a mesma chave de idempotência
  MUST retornar a versão já salva, sem criar duplicata; reutilizar a chave com conteúdo diferente
  MUST ser rejeitado como conflito.
- **FR-024**: O sistema MUST permitir registrar tempo de prática por habilidade sem exigir que
  todas as quatro sejam praticadas em cada sessão.

#### IA, progresso e proteção

- **FR-025**: No primeiro lançamento, o assistente de IA MUST oferecer, quando disponível,
  explicações de vocabulário, chunks e gramática e sugestões explicadas para melhorar textos,
  adaptadas ao perfil informado. Geração de exemplos, exercícios e sugestões de rotina por IA
  fica fora desse lançamento.
- **FR-026**: A IA MUST apresentar sugestões editáveis, apontar incerteza relevante e estimular
  tentativa própria antes de fornecer resposta completa quando a tarefa for de prática.
- **FR-027**: O sistema MUST mostrar o saldo da cota individual de IA e, no lançamento,
  permitir no máximo 10 solicitações por estudante a cada dia, respeitando também o orçamento
  global inicial de US$ 25 por mês. Ao atingir qualquer limite, MUST bloquear novas chamadas
  pagas, informar o motivo e quando a cota individual se renova, quando aplicável, sem apagar
  o trabalho nem impedir atividades essenciais. Os valores são configuráveis e exigem medição
  antes da abertura; o produto MUST NOT prometer disponibilidade ilimitada da IA.
- **FR-028**: O painel MUST mostrar tempo diário e semanal, tempo por habilidade, vocabulário e
  chunks em estudo, revisões pendentes, atividades concluídas, histórico e metas ajustáveis.
- **FR-029**: O sistema MUST permitir consultar, corrigir e excluir os dados pessoais e o
  histórico de estudo da própria pessoa, com informação clara sobre finalidade, compartilhamento
  e retenção. Antes de coletar dados reais, a política de cada categoria de dado MUST definir
  finalidade, base legal, acesso, prazo e procedimento de exclusão aprovados. No MVP, a pessoa
  MUST poder obter uma cópia de seus dados de conta e estudo, corrigir perfil, itens e registros
  de sessão, salvar nova versão de texto e excluir separadamente sessões, registros de material,
  itens e textos ou excluir a conta inteira. Excluir um item MUST remover suas revisões e
  contextos; excluir a conta MUST remover todos os dados pessoais ativos.
- **FR-030**: O sistema MUST validar entradas e limites, impedir acesso a dados de outra pessoa,
  proteger operações contra abuso e não expor segredos ou dados sensíveis em erros ou conteúdo
  público, conforme a constituição.
- **FR-031**: A experiência MUST ser utilizável em telas pequenas e com navegação acessível por
  teclado, identificação textual de controles e alternativas a interações apenas por áudio.

### Regras de negócio

- **BR-001**: O nível inicial é autodeclarado; resultados do MVP não constituem certificação de
  proficiência.
- **BR-002**: Uma atividade só é sugerida para uma janela se sua duração estimada não exceder o
  tempo informado e se respeitar as capacidades de ouvir, falar, ler e escrever dessa janela.
- **BR-003**: Sessão interrompida não conta como concluída; tempo efetivo pode ser registrado.
- **BR-004**: Frequência lexical é uma referência com fonte identificável, não uma ordem rígida.
- **BR-005**: Revisão manual não elimina nem posterga uma revisão já pendente sem aviso.
- **BR-006**: Texto, áudio, transcrição, exemplo e lista de frequência só podem ser publicados
  no aplicativo com autoria própria ou permissão/licença registrada que cubra o uso previsto.
  Sem essa prova, exibir apenas link e metadados permitidos; não copiar, transcrever ou oferecer
  material de terceiros como conteúdo interno.
- **BR-007**: Ajuda da IA é opcional e sujeita a limites declarados; feedback gerado não altera
  automaticamente o texto, avaliação ou preferências da pessoa.
- **BR-008**: Tempo, contagem de palavras e sequência de dias não são apresentados como garantia
  de fluência nem usados para penalizar pausas.
- **BR-009**: Salvar uma palavra ou chunk pode gerar sugestão para escrita ou fala, mas não cria
  atividade obrigatória nem registra prática não realizada.

### Key Entities

- **Estudante**: titular do acesso e dos dados de estudo.
- **Perfil de aprendizagem**: idiomas, nível declarado, objetivos, interesses, preferências e
  dificuldades percebidas do estudante.
- **Janela de disponibilidade**: duração, recorrência opcional, contexto e capacidades permitidas.
- **Preferências de estudo**: objetivos e escolhas editáveis que orientam sugestões no momento
  de iniciar uma janela ou sessão espontânea.
- **Atividade e sessão**: proposta de estudo e execução registrada, com habilidade, duração
  estimada, duração efetiva e estado.
- **Material**: texto, áudio, vídeo ou referência externa com tema, nível, duração, origem e
  condições de acesso.
- **Item de estudo**: palavra ou chunk, significado, exemplo, contexto, origem e estado de estudo.
- **Cartão e revisão**: apresentação do item, avaliação de lembrança e próximo vencimento.
- **Texto escrito**: produção do estudante e versões preservadas após revisão.
- **Interação de IA**: pedido e sugestão opcional, vinculados à finalidade e às regras de retenção.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em teste moderado com pelo menos 20 estudantes novos do público-alvo, após acesso
  à conta verificada, pelo menos 80% concluem perfil básico e iniciam uma primeira atividade em
  até 5 minutos, sem ajuda do moderador. O cronômetro começa na abertura do perfil.
- **SC-002**: Pelo menos 90% das sugestões avaliadas em cenários de 5, 10 e 20 minutos cabem
  na duração e respeitam as restrições de áudio, fala, leitura e escrita informadas.
- **SC-003**: Com os mesmos pelo menos 20 participantes e um material de teste acessível, pelo
  menos 80% conseguem salvar uma palavra ou chunk e realizar a primeira revisão sem instrução
  adicional; sucesso exige item salvo com contexto e resposta de revisão registrada.
- **SC-004**: Em testes de aceitação para cada um dos quatro níveis do catálogo, cada uma das
  quatro habilidades permite concluir e registrar ao menos uma atividade; shadowing permite
  repetir o áudio livremente.
- **SC-005**: Em simulação de indisponibilidade da IA, 100% das tarefas essenciais de planejar,
  estudar, salvar, revisar e consultar progresso continuam concluíveis.
- **SC-006**: O painel mostra totais que coincidem com o histórico registrado em todos os
  cenários de aceitação, inclusive sessões interrompidas.
- **SC-007**: Após realizar uma sugestão em janela real ou simulada, pelo menos 80% dos mesmos
  participantes atribuem nota 4 ou 5, em escala de 1 a 5, à adequação conjunta da atividade ao
  interesse e ao contexto; registrar nota e justificativa curta sem induzir a resposta.

## Escopo do MVP e funcionalidades futuras

**MVP**: perfil e acesso individual; janelas flexíveis; sugestões simples sem dependência da IA;
registro e
recomendação de materiais; textos curtos; vocabulário e chunks; revisão espaçada; atividades
básicas das quatro habilidades; shadowing; escrita com versões; IA opcional para tarefas
de explicação e melhoria de textos; painel de progresso; interface e apoio em português para
estudo de inglês. Cada área
pode começar com conteúdo e atividades limitados,
desde que o ciclo completo seja utilizável.

O catálogo mínimo de liberação, em **cada** um dos quatro níveis, contém pelo menos 3 textos
curtos acessíveis no aplicativo, 3 materiais de escuta recomendados, 2 links adicionais de
áudio ou vídeo, 2 trechos curtos com áudio autorizado para shadowing, 30 palavras de frequência
documentada e 10 chunks com função comunicativa e exemplo. Um mesmo material pode servir a
mais de uma habilidade quando o direito de uso permitir. Esse mínimo valida variedade inicial,
não constitui currículo completo. Cada nível MUST ter ao menos uma atividade de cada habilidade
que caiba em uma sessão de até 10 minutos.

**Futuro**: rede social, rankings e gamificação complexa, aulas ao vivo, marketplace,
reconhecimento ou avaliação avançada de pronúncia, geração ilimitada por IA e avaliação formal
de proficiência. Geração de exemplos, exercícios e sugestões de rotina pela IA, assim como
ampliação de idiomas e catálogo, depende de validação do MVP.

## Hipóteses de produto a validar

- **H-001**: Sessões curtas e ajustadas ao contexto aumentam a frequência real de estudo.
- **H-002**: Interesses pessoais tornam o input mais atraente e relevante que listas genéricas.
- **H-003**: Salvar itens do conteúdo consumido e revisá-los melhora retorno às sessões.
- **H-004**: Ajuda pontual da IA gera valor mesmo com limites de uso e alternativas manuais.
- **H-005**: Um painel sem punições ajuda a ajustar a rotina e manter engajamento.

## Assumptions

- O primeiro lançamento oferece português como idioma de interface e apoio e inglês como único
  idioma-alvo; o app não presume idioma nativo. Ampliar para outros pares é decisão futura.
- A pessoa informa o nível inicial; não haverá teste de nivelamento obrigatório no primeiro uso.
- O catálogo inicial pode ser pequeno e curado; a especificação não exige acesso automático a
  todas as fontes externas ou reprodução de obras protegidas.
- Áudio de referência e transcrição são opcionais por material; atividades que dependem deles
  só são sugeridas quando estiverem disponíveis e autorizados.
- A IA pode ter cotas e indisponibilidade; o núcleo de estudo permanece utilizável sem ela.
- Os percentuais de sucesso são metas iniciais para pesquisa de usabilidade, não resultados já
  observados nem garantias de aprendizagem.

## Decisões ainda abertas

- Seleção e comprovação operacional das fontes próprias, abertas ou licenciadas para textos,
  áudio, transcrições, exemplos e listas de frequência antes da publicação.
- Aprovação da base legal, dos prazos finais de retenção, do aviso de privacidade e dos termos
  de fornecedores antes de coletar dados reais, conforme a constituição.
- Aprovação operacional dos valores finais da cota individual e do orçamento global da IA,
  após medição de custo antes da abertura. O lançamento começa com os tetos do FR-027.
- Critérios de curadoria para nível, duração e qualidade das recomendações iniciais.
