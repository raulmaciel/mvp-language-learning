# Guia de validação do MVP

**Estado em 28/11/2026:** aplicação, scripts npm, banco local e pipeline implementados. Os comandos
técnicos foram executados no ambiente local conforme [evidências de liberação](../../docs/validation/release-evidence.md).
Os cenários com participantes, catálogo real, IA faturada e backup operacional ainda aguardam execução.

## Pré-requisitos

- Node.js 24 LTS, npm, PostgreSQL local isolado ou serviço de teste e navegador moderno.
- Email de teste ou capturador local; provedor de IA e adaptador de registro externo de exclusões
  falsos para testes. Chaves reais só em ambiente seguro e nunca em arquivo versionado.
- Catálogo de teste reduzido para fluxos isolados e conjunto de aceitação com o mínimo de
  `spec.md` nos quatro níveis: por nível, 3 textos, 3 materiais de escuta, 2 links adicionais,
  2 trechos autorizados para shadowing, 30 palavras com frequência documentada e 10 chunks com
  função e exemplo. Registrar fonte, condições de acesso e direitos de cada registro publicável.

## Inicialização local

Para iniciar o ambiente:

```powershell
npm ci
docker compose up -d db mail ledger
npm run db:migrate
npm run ledger:prepare
npm run dev
```

As variáveis exigidas devem ser documentadas em `.env.example` com valores fictícios. Para
rodar sem provedor de IA, configurar o modo de indisponibilidade explícita; o núcleo do estudo
deve continuar funcional. Ver [contrato da API](contracts/openapi.yaml) e
[modelo de dados](data-model.md) para preparar dados de teste.

## Verificações automatizadas

```powershell
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run test:security
npm run test:e2e
npm run privacy:restore-drill
```

O pipeline acrescenta varredura de segredos, dependências, migrações e build. Um comando
planejado não é evidência de aprovação até produzir resultado registrado no CI.

## Cenários de ponta a ponta

| Cenário | Passos resumidos | Resultado esperado |
|---|---|---|
| Primeiro estudo | Criar conta, verificar email, preencher perfil com apoio em português e alvo inglês, iniciar 5 min sem escuta/fala | Exerce instrução fixa de escrita ligada ao interesse e registra tempo sem catálogo, IA ou salvamento de texto |
| Sessão espontânea | Informar apenas duração; depois permitir áudio/fala explicitamente | Primeiro retorno é silencioso (leitura, escrita ou revisão); segundo pode incluir escuta/fala |
| Cobertura do catálogo | Consultar os quatro níveis e executar uma atividade de até 10 min por habilidade em cada um | Mínimos por nível presentes, fonte/acesso visíveis e nenhuma obra sem direito oferecida como conteúdo interno |
| Interrupção e correção | Interromper sessão, retomá-la pelo mesmo ID, concluir e corrigir tempo/percepção | Tempo anterior preservado sem duplicação; sessão concluída não retoma; painel reflete correção |
| Conteúdo e revisão | Abrir texto, salvar palavra e chunk, criar cartões, responder `again` e `easy`, ordenar pendências e marcar item conhecido | Contexto preservado; fila usa vencimento, avaliação e criação; marcação não altera agenda automaticamente |
| Materiais pessoais | Registrar material externo, sair da área e voltar; percorrer duas páginas e tentar consultar como outra conta | Lista mantém registros próprios em ordem estável; outra conta não os vê |
| Item repetido | Salvar mesma expressão a partir de dois materiais, repetir um pedido com a mesma Idempotency-Key e consultar contextos paginados | Um item por tipo/expressão normalizada e conta; dois contextos distintos, sem contexto duplicado por repetição |
| Histórico de revisão | Responder cartão vencido e manual, paginar histórico e filtrar por cartão de outra conta | Eventos próprios mostram avaliação, data e vencimentos anterior/novo; cartão alheio retorna 404 |
| Integração das habilidades | Salvar item na leitura ou escuta, abrir escrita/fala | Sugestão opcional usa item salvo; ignorá-la não cria tarefa |
| Shadowing | Ouvir áudio licenciado, repetir, negar microfone e concluir | Repetição funciona; negativa de microfone não bloqueia prática nem armazena voz |
| Escrita | Salvar texto, repetir POST com mesma Idempotency-Key após falha de rede, pedir sugestões e reescrever | Uma versão por chave; original permanece; IA não edita automaticamente |
| Acesso e exclusão de dados | Exportar JSON após reautenticação; corrigir e excluir sessão/item/texto ou conta | Exportação cobre conta e estudo sem segredos; registros próprios desaparecem e painel recalcula |
| Falha da IA | Consultar saldo; simular 10 pedidos no dia, orçamento mensal esgotado, timeout e 429 | Bloqueio sem chamada paga adicional, motivo e renovação individual quando couber; escrita, revisão, conteúdo e painel seguem utilizáveis |
| Painel | Completar e interromper sessões em habilidades distintas | Totais conferem com tempo efetivo e sessões concluídas no histórico |
| Exclusão | Solicitar exclusão de conta após reautenticação e simular falha do registro externo | Sessão revogada e dados ativos removidos somente com marcador confirmado; falha externa não declara exclusão concluída |

## Cenários de segurança e privacidade

1. Usuário A tenta consultar ou alterar IDs do usuário B em todas as rotas pessoais: recebe
   `404` ou `403` sem revelar existência ou dados do recurso.
2. Entradas fora de tipo, comprimento, enum ou limite recebem `400` estável; nenhum valor
   inválido chega ao banco ou ao provedor de IA.
3. Cadastro, login e reset resistem a enumeração e limites de tentativa; sessão revogada após
   redefinição de senha não autoriza requisição posterior.
4. Requisição de mutação de origem não confiável é rejeitada; cookies têm atributos esperados.
5. Varreduras não encontram segredos no repositório ou bundle cliente; logs não mostram textos,
   tokens, email completo nem prompts.
6. Cota por usuário e teto global resistem a chamadas paralelas; pedido idempotente não cobra
   ou registra uso duplicado.
   Para materiais e itens, chave repetida com mesmo corpo retorna o resultado anterior; chave
   repetida com corpo diferente recebe conflito, inclusive sob concorrência.
7. Restauração de backup anterior a exclusão de conta, sessão, material, item e texto em
   ambiente isolado reaplica marcadores externos antes de abrir acesso; falha de replay bloqueia
   reabertura. Repetição do mesmo pedido não cria registro duplicado.

## Metas de aceitação e liberação

- Executar cenários SC-001 a SC-007 de `spec.md`, distinguindo metas de pesquisa de testes
  técnicos. Para SC-001, SC-003 e SC-007, usar os mesmos pelo menos 20 participantes novos,
  cronometrar a partir do perfil após conta verificada, verificar item salvo e revisão registrada,
  e colher nota 1–5 após a atividade sem indução. Registrar amostra, tempos, notas e falhas.
- Sob 50 usuários simultâneos no ambiente de teste, medir p95 de rotas comuns abaixo de 1 s e
  sugestão abaixo de 2 s, conforme `plan.md`; registrar custo/memória antes de dimensionar.
- Testar navegação por teclado, rótulos textuais, contraste e fluxos em largura móvel; não
  depender exclusivamente de áudio para completar uma atividade.
- Antes da produção, cumprir todos os gates de [security.md](security.md), incluindo política
  de dados aprovada, licenças, backup restaurado e orçamento de IA testado.
