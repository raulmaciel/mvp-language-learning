# Custo e alertas de IA

Estado em 28/11/2026: `AI_MODE=disabled` no ambiente local; não há chave nem modelo configurados. Não houve chamada faturada às duas funções reais (`explanation` e `writing_feedback`), portanto **não há custo real medido, alerta externo ativo nem aprovação operacional**. Os testes usam provedor simulado; não contam como medição financeira.

O código reserva custo antes de chamar o provedor, aplica inicialmente 10 pedidos por pessoa por dia e orçamento global de US$ 25 por mês estimados, e devolve motivo distinto para limite individual e global. Esses valores são parâmetros iniciais de teste, não uma projeção de fatura. Abertura real requer preço verificado do modelo configurado, medição de tokens e custo das duas funções em amostra controlada, teto externo inferior ao limite de cobrança da conta e alertas ativos com responsável e procedimento de desligamento.

| Evidência exigida | Situação |
|---|---|
| Modelo e preços contratados por milhão de tokens | Pendente |
| Amostra real de explicações: entrada, saída, p95 e custo | Pendente |
| Amostra real de feedback de escrita: entrada, saída, p95 e custo | Pendente |
| Teste de orçamento global e teto individual contra faturamento real | Pendente |
| Alerta externo, destinatário, limiar e teste de disparo | Pendente |
| Aprovação operacional para `AI_MODE=enabled` | Pendente |

Até fechar esses itens, mantenha `AI_MODE=disabled`. Falhas de IA não bloqueiam estudo manual.

## Procedimento para a amostra controlada

1. A operação define modelo, região, fornecedor, preços efetivos de entrada/saída, teto externo de cobrança, destinatário dos alertas e um limite máximo para o ensaio. Registra aprovação e data sem colocar a chave no repositório.
2. Em ambiente de teste isolado, habilita temporariamente a IA para uma conta sintética. Executa amostras separadas de `explanation` e `writing_feedback` com entradas fictícias e tamanhos curto, médio e máximo aceito. Registra somente ID do ensaio, função, horário, tamanho aproximado, tokens de entrada/saída, duração e custo; não registra prompts ou texto pessoal.
3. Para cada função, calcula custo por pedido como `(tokens_entrada × preço_entrada + tokens_saída × preço_saída) / 1_000_000`, compara a cobrança do provedor com `ai_request_audit` e com `ai_usage_monthly`, e anota p95 e maior custo observado. Confirma que a reserva cobre o pior caso configurado; se não cobrir, ajusta reserva ou limite antes de abrir a função.
4. Verifica o 11º pedido da mesma pessoa no dia e a próxima solicitação que excederia o orçamento mensal, inclusive em concorrência; nenhum deles deve chamar o provedor. O teste automatizado com provedor falso cobre a lógica, mas deve ser confrontado com a amostra faturada.
5. Configura alerta externo abaixo do teto de cobrança da conta, registra limiar e destinatário, provoca um disparo controlado e arquiva a evidência de recebimento. Registra quem desliga `AI_MODE` e em quanto tempo. Depois da amostra, desativa a IA até a aprovação operacional.

| Função | Modelo/preço verificado | Pedidos da amostra | Tokens e custo reais | p95 | Divergência com fatura | Estado |
|---|---|---:|---|---|---|---|
| `explanation` | Pendente | 0 | Pendente | Pendente | Pendente | Bloqueado |
| `writing_feedback` | Pendente | 0 | Pendente | Pendente | Pendente | Bloqueado |

O teto de 10 pedidos por pessoa/dia e US$ 25/mês está implementado, mas permanece **provisório**. Não se pode confirmar a suficiência do teto nem ativar alertas sem modelo, credencial, conta de cobrança e responsável operacional definidos.
