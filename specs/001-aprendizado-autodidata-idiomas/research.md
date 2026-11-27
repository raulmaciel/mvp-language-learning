# Pesquisa e decisões técnicas — MVP de idiomas

**Data da revisão:** 2026-11-26. Preços, cotas e versões devem ser reconferidos antes da contratação.

## Critérios de decisão

Segurança e privacidade são eliminatórios; entre opções viáveis, priorizar tempo de entrega,
custo fixo baixo, operação simples, portabilidade e qualidade em telas pequenas. A aplicação
precisa de autenticação, persistência relacional, áudio no navegador e chamadas de IA pontuais.

## Plataforma web e arquitetura

**Decisão:** monólito modular em Next.js (App Router), TypeScript, React e Node.js 24 LTS,
entregue como aplicação web responsiva. Componentes de servidor cuidam de dados; componentes
interativos ficam restritos a formulários, áudio, revisão e escrita. API e UI rodam no mesmo
serviço. CSS Modules e CSS padrão são suficientes no início; evitar um kit visual pesado.

**Racional:** um único runtime e uma implantação reduzem a operação; React facilita estados
interativos e a web móvel evita manter dois aplicativos nativos. Next.js documenta implantação
em servidor Node ou contêiner, sem depender de um provedor específico. Node 24 permanece LTS.
Ver [Next.js App Router](https://nextjs.org/docs/app),
[opções de deploy](https://nextjs.org/docs/app/getting-started/deploying) e
[ciclo de versões Node.js](https://nodejs.org/en/about/previous-releases).

| Alternativa | Pontos fortes | Custo/limitação para este MVP | Decisão |
|---|---|---|---|
| Next.js monólito modular | Uma base TypeScript, UI interativa e servidor juntos | Requer disciplina para não expor lógica server-side e não inflar o bundle | Escolhida |
| Django com templates e JavaScript pontual | Autenticação e ORM maduros, poucas peças | Interações de escrita, revisão e áudio exigiriam mais JavaScript avulso ou segunda UI | Reserva viável |
| React separado + API Django/FastAPI | Limites explícitos e equipes independentes | Duas implantações, contratos e autenticação entre origens elevam esforço inicial | Adiar |
| Aplicativo nativo | Boa integração com dispositivos | Duas plataformas e backend aumentam custo antes de validar o produto | Futuro |

O guia oficial do Django confirma sua robustez de implantação, mas também a configuração
operacional necessária: [checklist de deploy](https://docs.djangoproject.com/en/6.0/howto/deployment/checklist/).

## Identidade, persistência e validação

**Decisão:** PostgreSQL gerenciado; Drizzle ORM com migrações SQL versionadas; Better Auth com
contas de email e senha, verificação de email, recuperação de senha, sessões em banco e
revogação de sessões após redefinição; Zod para validação explícita em cada entrada do servidor.
Usar `user_id` em todas as tabelas pessoais e checagem de posse em cada leitura e mutação.

**Racional:** PostgreSQL dá transações e índices para cartões, revisões, sessões e cotas. Drizzle
mantém SQL inspecionável e migrações portáveis. Better Auth oferece autenticação sem criar
senhas e sessões do zero; sua proteção de origem/CSRF e limitação de taxa precisam ser
configuradas corretamente. A validação de Zod não substitui limites no banco nem autorização.
Ver [migrações Drizzle](https://orm.drizzle.team/docs/kit-overview),
[Better Auth com Drizzle](https://better-auth.com/docs/adapters/drizzle),
[verificação e reset de senha](https://better-auth.com/docs/authentication/email-password),
[segurança de origem](https://better-auth.com/docs/reference/security) e
[rate limiting persistente](https://better-auth.com/docs/concepts/rate-limit).

**Alternativas consideradas:** Supabase Auth + Postgres reduz trabalho de autenticação, mas
acopla identidade e políticas de acesso à plataforma. Seu plano gratuito não inclui backup
automático, por isso não basta como base de produção com dados pessoais. Auth.js/implementação
própria exigiria mais decisões de fluxo de credenciais. O PostgreSQL padrão mantém a migração
de dados possível mesmo ao trocar provedor. Ver
[preços e backups Supabase](https://supabase.com/pricing).

## Hospedagem e custo

**Decisão:** um serviço web pago de entrada e um PostgreSQL pago gerenciado no Render, na mesma
região e com conexão privada; email transacional via adaptador simples, inicialmente Resend.
Ambientes de teste e produção separados. Começar com uma instância por ambiente; adicionar
réplicas só após métricas de demanda e revisão de sessões, limites e conexões.

**Racional:** Render executa servidor Node e oferece rede privada e recuperação em banco pago.
Seu plano gratuito é descrito como inadequado para produção; o Hobby gratuito da Vercel é
restrito a uso não comercial, incompatível com a trajetória do projeto. O custo inicial de
referência em 2026-11-26 é cerca de US$ 7/mês para serviço web de entrada e US$ 6/mês para
PostgreSQL pago básico, antes de domínio, impostos, excedentes, email e IA. São preços de
referência, não orçamento garantido; validar memória, conexões e armazenamento com carga real.
Render informa PITR de 3 dias para banco pago em workspace Hobby. Ver
[preços Render](https://render.com/pricing),
[rede privada](https://render.com/docs/private-network),
[backups](https://render.com/docs/postgresql-backups),
[limitações do plano gratuito](https://render.com/docs/free) e
[restrição comercial da Vercel Hobby](https://vercel.com/docs/plans/hobby).
Resend oferece cota gratuita de email transacional, sujeita a limites e mudanças:
[preços Resend](https://resend.com/pricing).

**Alternativas consideradas:** Vercel Pro + Postgres gerenciado funciona, mas separa
faturamento e rede de banco; Supabase Pro concentra Postgres/Auth, porém eleva acoplamento;
VPS próprio pode custar menos em dinheiro e mais em manutenção, backup e resposta a incidentes.

**Exceção mínima de armazenamento:** exclusões de conta e de recursos pessoais precisam
sobreviver à restauração de um backup anterior ao pedido. Um objeto privado em armazenamento
gerenciado, fora do ciclo de backup do PostgreSQL, mantém somente escopo, HMACs de identificadores
e instante. Isso adiciona um serviço e custo operacional sujeito a avaliação de fornecedor e
retenção antes de dados reais; evita manter um segundo banco ou serviço próprio. O custo de
referência de hospedagem acima não inclui esse armazenamento e deve ser revalidado.

## IA com custo controlado

**Decisão:** interface interna `AIProvider` com operações `explain` e `suggestWritingChanges`,
respostas em formato validado e adaptadores trocáveis. Primeiro adaptador: OpenAI Responses API,
modelo `gpt-6-luna` configurável. Não usar IA para agenda, geração de exercícios ou exemplos
abertos no primeiro lançamento. Nenhuma chave vai ao cliente. `store: false` quando suportado,
sem presumir retenção zero; revisar termos, local de processamento e transferência antes de
enviar texto de estudantes. Ver [modelo](https://developers.openai.com/api/docs/models/gpt-6-luna),
[preços](https://developers.openai.com/api/docs/pricing),
[saídas estruturadas](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses),
[práticas de produção](https://developers.openai.com/api/docs/guides/production-best-practices)
e [controles de dados](https://developers.openai.com/api/docs/guides/your-data).

**Controles:** no lançamento, até 10 pedidos por estudante/dia e orçamento global inicial de
US$ 25/mês, ambos configuráveis após medição prévia à abertura. Mostrar saldo diário, bloquear
novas chamadas pagas ao atingir qualquer teto e informar motivo e renovação individual quando
aplicável. Aplicar teto de tokens por entrada e resposta, timeout e uma tentativa curta para
falha transitória, sem retry automático em
429/limite de orçamento. Reserva atômica de cota em PostgreSQL antes da chamada e acerto do
consumo após a resposta; disponibilidade negada quando o orçamento acabar. Alertas do
provedor e desligamento local complementam o teto. Não registrar prompts nem respostas em logs.
Para preço, usar tabela configurável e reconferida; a estimativa serve para bloqueio preventivo,
não como contabilidade financeira exata. Nenhuma função essencial depende da IA.

**Alternativas consideradas:** usar um SDK único diretamente em cada tela seria mais rápido no
primeiro dia, mas espalharia regras de custo e privacidade; múltiplos provedores simultâneos
geram manutenção desnecessária. Um adaptador e um contrato próprio mantêm a troca viável.

## Conteúdo e experiência de estudo

**Decisão:** catálogo inicial pequeno e curado nos níveis iniciante, básico, intermediário e
avançado. Por nível, o mínimo de liberação é 3 textos curtos no app, 3 materiais de escuta
recomendados, 2 links adicionais de áudio/vídeo, 2 trechos autorizados para shadowing,
30 palavras com frequência documentada e 10 chunks com função comunicativa e exemplo.
Um material pode servir a mais de uma habilidade se os direitos permitirem. A recomendação é
determinística: filtra duração, capacidades da janela e nível, depois ordena por interesse,
revisões pendentes e variedade de habilidade. Não usar IA para recomendar. Áudios próprios ou
licenciados são requisito para o shadowing básico; se o catálogo inicial não os tiver, a
liberação não satisfaz FR-021. O usuário pode registrar materiais externos, mas o serviço não
raspa nem republica conteúdo de terceiros.

**Alternativas consideradas:** catálogo amplo automatizado aumenta custo de curadoria e risco
de direitos; conteúdo inteiramente externo dificulta salvar contexto e garantir shadowing.

## Decisões operacionais antes de liberar dados reais

1. Fechar inventário de dados, finalidade, base legal, aviso de privacidade, prazo de retenção
   e fluxo de exclusão; a análise jurídica e de fornecedores deve ocorrer antes da produção.
2. Validar licenças e disponibilidade do catálogo mínimo de inglês, inclusive áudios.
3. Medir custo real por chamada de IA e ajustar limites antes de liberar a função.
4. Testar restauração de backup e exclusão pós-restauração; o backup do provedor não substitui
   o procedimento operacional do projeto.

Essas são condições de liberação, não dúvidas de stack. A
[ANPD oferece guia de segurança para agentes de pequeno porte](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte).
