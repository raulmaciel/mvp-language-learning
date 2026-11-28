# Custo e alertas de IA

Estado em 27/11/2026: `AI_MODE=disabled` no ambiente local. Não houve chamada faturada às duas funções reais (`explanation` e `writing_feedback`), portanto **não há custo real medido nem aprovação operacional**. Os testes usam provedor simulado.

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
