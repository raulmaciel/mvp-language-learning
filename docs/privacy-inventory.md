# Inventário de dados — proposta para revisão

Estado em 27/11/2026: **sem aprovação jurídica ou operacional para dados reais**. As bases abaixo são hipóteses de trabalho, não parecer jurídico. A [LGPD, art. 7º e art. 18](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) orienta a avaliação de hipótese legal e direitos do titular; o [guia da ANPD sobre legítimo interesse](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_hipoteses_legais_tratamento_de_dados_pessoais_legitimo_interesse) exige análise contextual antes de usar essa hipótese. Responsável jurídico e operador devem aprovar finalidade, aviso, fornecedores e prazos antes da coleta real.

| Categoria e tabelas | Finalidade | Base proposta, sujeita a aprovação | Acesso | Retenção proposta e exclusão | Fornecedor |
|---|---|---|---|---|---|
| Conta, email, credencial e verificação (`auth_user`, `auth_account`, `auth_verification`) | Criar e proteger acesso | Execução do serviço; segurança de conta a avaliar | Titular e autenticação no servidor | Até exclusão da conta; verificações até expirar | Banco e email transacional a contratar |
| Sessões autenticadas (`auth_session`, `privacy_grant`) | Manter acesso e prova curta de senha | Execução do serviço e segurança a avaliar | Autenticação no servidor | Sessão até expirar; concessão de privacidade por 5 min ou uso único | Banco a contratar |
| Perfil, interesses, nível e preferências (`learner_profile`) | Adaptar estudo | Execução do serviço | Titular e lógica de sugestões | Até exclusão da conta | Banco a contratar |
| Janelas, sessões, tempo e dificuldade (`availability_window`, `study_session`, `session_item`) | Organizar estudo e progresso | Execução do serviço | Titular | Até exclusão seletiva ou da conta | Banco a contratar |
| Materiais pessoais, itens, contextos, listas e chaves de idempotência (`learner_material`, `study_item`, `item_context`, `item_list`, `item_list_entry`, `content_write_request`) | Guardar vocabulário e evitar duplicação | Execução do serviço | Titular | Até exclusão seletiva ou da conta | Banco a contratar |
| Revisões (`review_card`, `review_event`) | Agendar e mostrar histórico | Execução do serviço | Titular | Até exclusão do item ou da conta | Banco a contratar |
| Textos e versões (`writing_document`, `writing_version`) | Guardar escrita original e revisões | Execução do serviço | Titular | Até exclusão do texto ou da conta | Banco a contratar |
| Metas (`learner_goal`) | Mostrar acompanhamento | Execução do serviço | Titular | Até exclusão da conta | Banco a contratar |
| Cota e auditoria de IA (`ai_usage_daily`, `ai_request_audit`, `ai_request_result`) | Controlar limite, custo e repetição de pedido | Uso opcional após aviso; hipótese final a validar | Titular para resultado; operador para metadados mínimos | Proposta: respostas e auditoria por até 30 dias; cota até exclusão da conta | Banco e provedor de IA a aprovar; IA desativada por padrão |
| Limites de abuso (`abuse_limit`) | Proteger login e mutações | Segurança e legítimo interesse **a avaliar** | Servidor e operação | Janela curta; limpeza proposta após 24 h | Banco a contratar |
| Marcadores de exclusão (`deletions/pending`, `deletions/complete`) | Impedir reaparecimento após restauração | Cumprimento de exclusão; hipótese a validar | Operação restrita; HMAC sem email ou texto | Pelo menos até encerrar a janela de todos os backups que possam reintroduzir dados; prazo final pendente | S3 privado separado do banco, fornecedor a aprovar |
| Backups, logs e métricas | Recuperação, segurança e diagnóstico | Segurança e obrigação aplicável a avaliar | Operação restrita | Janela do provedor e prazo curto de logs a definir; replay obrigatório após restauração | Hospedagem, backup e observabilidade a contratar |

O app exporta os dados de conta e estudo em JSON após reautenticação e exclui dados ativos com marcador externo. Credenciais, tokens e segredos ficam fora da exportação. Dados agregados globais de custo de IA (`ai_usage_monthly`) não identificam uma conta. A política de backup, retenção de marcadores, transferência internacional, acesso dos operadores e texto do aviso ao usuário ainda precisam de decisão documentada.

## Decisões exigidas antes de coletar dados reais

| Decisão | Responsável | Evidência de aprovação | Estado |
|---|---|---|---|
| Base legal por finalidade e aviso ao titular ([rascunho](privacy-notice-draft.md)) | Jurídico/controlador | Parecer ou revisão versionada, nome e data | Pendente |
| Prazo de IA, logs, limites de abuso e backup | Jurídico + operação | Política aprovada com datas e execução de expurgo | Pendente |
| Retenção do marcador externo além de todos os backups restauráveis | Jurídico + operação | Janela de backup, margem, teste de replay | Pendente |
| Banco, email, S3, observabilidade e provedor de IA | Operação + jurídico | Contratos, região, acesso e transferência revisados | Pendente |
| Canal de direitos e identidade do controlador | Controlador | Dados completos no aviso publicado | Pendente |

Enquanto essas decisões estiverem pendentes, os valores de retenção implementados são apenas parâmetros de desenvolvimento e o ambiente não deve receber dados reais.
