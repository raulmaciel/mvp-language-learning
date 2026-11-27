# Estratégia de segurança e privacidade

**Escopo:** desenho para o MVP. Controles devem ser verificados em código, testes e ambiente
antes de produção. A constituição v1.0.0 é a regra superior.

## Limites de confiança e ameaças

| Fronteira | Risco principal | Controle planejado |
|---|---|---|
| Navegador → rotas web/API | Entrada maliciosa, sessão roubada, CSRF, abuso | TLS, cookies seguros, autenticação em cada rota, validação no servidor, origem confiável, limites por IP/conta |
| Usuário A → dados do usuário B | IDOR e vazamento por consulta | Toda consulta/mutação filtrada por `user_id` da sessão; IDs fornecidos pelo cliente nunca estabelecem posse |
| App → PostgreSQL | Injeção, privilégio excessivo, perda | Consultas parametrizadas, credencial de privilégio mínimo, rede privada, migrações separadas, backup e teste de restauração |
| App → registro externo de exclusões | Reaparecimento de dados após restauração, vazamento de identificadores | Objeto privado criptografado fora do backup do banco, HMAC de IDs, acesso mínimo, gravação confirmada antes da exclusão e replay bloqueante |
| App → email | Exposição de endereço e abuso de envio | Adaptador no servidor, cota por conta/IP, templates sem dados de estudo, chave em segredo |
| App → IA | Vazamento de textos/chaves, prompt injection, custo | Requisição mínima, sem chave no cliente, limite de entrada/saída, cota atômica, resposta validada, sem ferramentas acionáveis |
| Conteúdo externo → app | Direitos autorais, URL maliciosa, XSS | Apenas link/metadados com esquema HTTP(S) permitido, sem fetch pelo servidor, sem HTML externo renderizado |

Referências de implementação: [OWASP Top 10](https://owasp.org/projects/top-ten?lang=en),
[segurança de dados do Next.js](https://nextjs.org/docs/app/guides/data-security) e
[guia de segurança da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte).

## Autenticação e autorização

- Better Auth com email/senha, verificação de email antes de sessão, recuperação de senha,
  revogação de todas as sessões após reset e sessões em banco. Hash de senha fica sob a
  biblioteca; não criar hash ou token de sessão próprio.
- Cookie de sessão `HttpOnly`, `Secure` em produção e `SameSite=Lax` ou mais restritivo após
  teste dos fluxos de email. Origens confiáveis em allowlist exata por ambiente; nunca deixar
  `localhost` na produção, desativar compartilhamento entre subdomínios por padrão.
- Toda rota de API e ação do servidor valida sessão e autorização ao recurso. Um layout ou
  middleware de navegação não substitui a checagem no ponto da operação. O próprio guia do
  [Next.js](https://nextjs.org/docs/app/guides/authentication) exige tratar ações/rotas como
  entradas públicas.
- Listas pessoais de materiais, contextos e eventos de revisão filtram `user_id` na consulta;
  filtros por item/cartão e origem pessoal verificam posse na mesma operação. Cursores não
  concedem acesso e não revelam identificadores de outra conta.
- Respostas de login, cadastro e reset não revelam existência de email. Limites persistentes
  para autenticação e reset; alertas de tentativas anômalas. Reautenticar para exclusão de conta.
- Dois papéis bastam no MVP: `learner` para dados próprios e `catalog_admin` para publicar
  conteúdo. Rotas administrativas separadas, acesso explícito e teste de menor privilégio.

## Entrada, saída e transporte

- Zod valida tipo, formato, comprimento, enum e limites em cada comando recebido do cliente;
  campos desconhecidos são rejeitados. O banco reforça `NOT NULL`, FK, unicidade e `CHECK`.
- Rejeitar URL que não seja `https:` (exceção local só em desenvolvimento), credenciais em URL,
  hosts internos em qualquer função que venha a buscar URL; no MVP, o servidor não faz fetch de
  URL de material fornecida pelo usuário. Renderizar texto de estudante como texto, não HTML.
- Limitar corpos HTTP, páginas, tamanho de escrita e trechos enviados à IA. Mensagens de erro
  públicas são estáveis e não incluem stack trace, SQL, conteúdo pessoal ou configuração.
- TLS obrigatório em trânsito. Banco gerenciado com criptografia em repouso verificada no
  contrato do provedor; se essa garantia não existir, a produção não é liberada.

## IA e controle de gastos

- Implementar `AIProvider` com dois métodos internos e saída estruturada validada. O adaptador
  inicial é OpenAI; provedor/modelo vêm de configuração do servidor. Credenciais em variáveis
  de ambiente/secret manager, por ambiente, com rotação e sem prefixo público de frontend.
- Antes da primeira chamada, informar ao estudante que seu texto ou dúvida será enviado a um
  terceiro, para qual finalidade, e disponibilizar aviso de privacidade. Enviar apenas idioma,
  nível e trecho necessário; não enviar email, nome, histórico integral ou áudio.
- Fixar teto de entrada e saída; rejeitar pedido acima do limite. `store: false` quando
  aplicável, reconhecendo que isso não equivale a retenção zero pelo fornecedor. Não incluir
  ferramentas de navegação, execução ou acesso ao banco na chamada do modelo.
- Reservar cota atômica por usuário/dia e global/mês antes da chamada. Valor inicial de teste:
  10 pedidos por usuário/dia e US$ 25/mês estimados; ajustar após medir. O teto local deve ser
  inferior ao limite externo configurado no provedor. Cobrança inesperada ou falha de medição
  desativa a IA, nunca o núcleo de estudo.
- Exibir saldo diário de solicitações e data da próxima renovação individual. Ao atingir a cota
  individual ou o orçamento global, não chamar o provedor; devolver motivo distinto, sem expor
  informações internas de faturamento. A cota global pode suspender IA antes da renovação diária.
- Timeout de 12 s; uma tentativa curta só em erro de rede transitório e se a reserva cobrir o
  pior caso. Em `429`, timeout, erro do provedor ou orçamento esgotado, devolver estado claro e
  permitir continuar manualmente. Nunca salvar sugestão de IA sobre texto original sem ação
  explícita do estudante.
- Registrar apenas status, propósito, tokens e custo estimado. Não registrar prompt, resposta,
  chave ou texto. Respostas são sugestões, não avaliação infalível.

## Privacidade, retenção e direitos do titular

- Manter inventário por categoria: identidade e email para conta; perfil para personalização;
  janelas/sessões/itens/revisões/textos para estudo; metadados mínimos de idempotência de
  conteúdo e de IA para evitar duplicação, cota e abuso.
  Definir finalidade, base legal, compartilhamentos e prazo antes de aceitar dados reais.
- Proposta operacional: dados de estudo persistem até exclusão pelo usuário; metadados de IA
  por 30 dias; sessões autenticadas conforme expiração configurada; backups até o fim da janela
  do provedor. A política final requer revisão antes da produção.
- Consulta, correção e exclusão da própria conta e histórico disponíveis no produto. Exclusão
  revoga acesso e remove dados ativos; pedidos de exclusão precisam sobreviver à restauração de
  backup para evitar reaparecimento de dados. Não usar conteúdo de escrita em analytics.
- Antes de excluir conta ou recurso pessoal, confirmar marcador mínimo de exclusão em objeto
  privado fora do backup do banco: escopo, HMAC de conta/recurso e instante, sem email ou texto.
  Proteger a chave no servidor, limitar acesso e reaplicar marcadores antes de abrir um banco
  restaurado. Falha de gravação impede exclusão; falha de remoção após marcador mantém pedido
  pendente para repetição idempotente, sem resposta de conclusão. A política de retenção do
  marcador e a revisão do fornecedor são gates de produção.
- Logs e métricas guardam apenas identificador de requisição, rota, classe de erro e duração;
  mascarar IP quando possível e definir retenção curta. Acesso a logs limitado à operação.

## CI/CD, monitoramento e recuperação

- CI: instalação por lockfile, checagem de tipos/lint, testes unitários, integração, E2E de
  fluxos críticos, varredura de segredos, dependências e migrações. Achado crítico sem correção
  bloqueia deploy. Revisão humana de mudanças em autenticação, dados, IA e permissões.
- Produção: `NODE_ENV=production`, debug desativado, segredos distintos, HTTPS, domínios
  permitidos, limites de requisição e alertas de erros, latência, uso de banco e custo de IA.
- Banco pago com PITR. Simular restauração em ambiente isolado antes de liberação e
  periodicamente; registrar RPO/RTO observados. Fazer backup lógico externo se a janela do
  provedor for insuficiente. Migrações destrutivas exigem plano de rollback testado.
- Deploy de versão registra commit/release, resultados de gates e plano de reversão. Variáveis
  de produção não são copiadas para ambientes de preview.

## Gates de produção

1. Inventário, aviso de privacidade, base legal, retenção, exclusão e fornecedores revisados.
2. Mínimo do catálogo por cada um dos quatro níveis da especificação publicado com origem,
   condição de acesso, direitos de reprodução e disponibilidade verificados; nenhuma obra sem
   comprovação é servida pelo app.
3. Testes de autorização cruzada, validação, CSRF, rate limiting, sessão/reset, cota de IA e
   falhas do provedor aprovados; nenhuma credencial no cliente ou repositório.
4. Varredura sem segredos nem vulnerabilidade crítica aberta; backup restaurado e exclusões de
   conta e seletivas reaplicadas a partir do registro externo em simulação.
5. Custo, memória e latência medidos com carga inicial; orçamento e alertas ativados.
