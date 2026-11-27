<!--
Sync Impact Report
- Version change: modelo inicial sem versão -> 1.0.0
- Modified principles: cinco campos de exemplo -> seis princípios definidos pelo projeto
- Added sections: Padrões obrigatórios; Critérios de conformidade
- Removed sections: nenhuma seção de projeto existente
- Follow-up TODOs: nenhum
Este relatório é temporário e deve ser removido antes do commit.
-->
# Constituição de Engenharia da Plataforma de Aprendizado de Idiomas

## Core Principles

### I. SECURITY-FIRST

Toda funcionalidade MUST ser projetada com segurança desde a concepção. Credenciais, chaves de
API, tokens e senhas MUST NOT aparecer no código-fonte, repositório, logs, respostas públicas ou
frontend. Segredos MUST ser fornecidos por variáveis de ambiente no servidor ou por serviço
apropriado de gerenciamento de segredos. O backend MUST validar tipo, formato, tamanho e limites
de toda entrada não confiável, inclusive dados recebidos de integrações. Rotas e operações
protegidas MUST aplicar autenticação, autorização por recurso e menor privilégio. A análise de
ameaças e os testes MUST cobrir riscos aplicáveis do OWASP Top 10 vigente, abuso, limitação de
taxa e erros sem vazamento de detalhes internos. Esses controles protegem usuários e o produto
desde o MVP.

### II. ARQUITETURA E ESCALABILIDADE

O código MUST separar apresentação, regras de negócio, persistência e integrações por contratos
claros. Módulos MUST ter responsabilidades identificáveis e dependências explícitas. SOLID, DRY
e KISS MUST orientar decisões quando reduzirem acoplamento e complexidade real; abstrações sem
uso demonstrado MUST NOT ser adicionadas apenas por uma escala futura hipotética. Estado local,
sessões e serviços externos MUST ter limites documentados para permitir evolução e escalabilidade
horizontal quando houver necessidade comprovada. O MVP MUST preferir a solução mais simples que
atenda aos requisitos atuais sem impedir mudanças razoáveis.

### III. QUALIDADE E DOCUMENTAÇÃO

Código, nomes e estrutura MUST seguir convenções consistentes no projeto. APIs, contratos,
funções públicas e decisões arquiteturais relevantes MUST ter documentação proporcional à sua
complexidade. README e instruções de instalação, configuração e execução MUST ser atualizados
na mesma mudança que alterar esses procedimentos. Mudanças de lógica MUST ter testes unitários;
fluxos entre módulos, banco ou serviços MUST ter testes de integração; superfícies sensíveis
MUST ter testes de segurança relevantes, incluindo autorização, validação e tratamento de erros.
Cada teste MUST verificar comportamento observável e regressões possíveis.

### IV. PRIVACIDADE E PROTEÇÃO DE DADOS

O tratamento de dados pessoais MUST ter finalidade definida, base legal identificada e coleta
limitada ao necessário, conforme os princípios aplicáveis da LGPD. Dados pessoais MUST ser
protegidos em trânsito e em repouso por controles adequados à sensibilidade e ao risco. Logs
MUST NOT conter senhas, tokens ou conteúdo pessoal sensível; identificadores MUST ser reduzidos
ou mascarados quando possível. Cada categoria de dado MUST ter regra documentada de retenção,
acesso e exclusão. Integrações que recebam dados pessoais MUST ser avaliadas antes do uso.

### V. DEPLOY E PRODUÇÃO

Desenvolvimento, teste e produção MUST ter configurações e segredos separados. Toda entrega
para produção MUST passar por CI/CD com build, testes, análise de dependências e varredura de
segredos automatizados. Falhas críticas de segurança conhecidas e segredos detectados MUST
bloquear o deploy até correção e nova verificação. Configurações MUST ser seguras por padrão,
incluindo permissões mínimas, tratamento seguro de erros e desativação de modos de depuração
em produção. O processo de entrega MUST registrar versão, resultado das verificações e caminho
de reversão.

### VI. PRINCÍPIOS DO MVP

Toda funcionalidade MUST demonstrar vínculo com uma necessidade essencial ou hipótese de
validação do produto. Soluções MUST evitar complexidade prematura e manter um caminho de
evolução para um produto comercial. Prazo de entrega MUST NOT justificar omitir controles de
segurança, privacidade, testes ou documentação exigidos nesta constituição. Propostas futuras
MUST explicitar escopo, critério de sucesso e custo de manutenção antes da implementação.

## Padrões obrigatórios

- Segredos MUST ficar fora de arquivos versionados e do cliente; exemplos de configuração MUST
  usar valores fictícios. A ausência de configuração obrigatória MUST causar falha segura e clara.
- Toda entrada externa MUST ser validada no limite do backend; consultas e operações MUST usar
  mecanismos seguros contra injeção e checar autorização no servidor, inclusive por objeto.
- Endpoints e operações sujeitos a abuso MUST ter limites apropriados ao risco. Respostas de erro
  MUST ser úteis ao usuário sem revelar segredos, consultas, caminhos internos ou stack traces.
- Dados pessoais MUST ter inventário de finalidade, acesso, retenção e exclusão; novas coletas ou
  compartilhamentos MUST atualizar esse inventário antes da liberação.
- Dependências, serviços e estrutura de infraestrutura MUST ser escolhidos pelo requisito atual.
  Uma camada adicional MUST ter justificativa registrada de benefício, custo e alternativa simples.

## Critérios de conformidade

Antes de concluir uma tarefa ou aprovar uma mudança, a revisão MUST encontrar evidência de:

1. Requisitos e critérios de aceitação vinculados a uma necessidade do MVP.
2. Limites de confiança identificados, entradas validadas no backend e permissões verificadas
   por testes quando a mudança expuser dados ou operações protegidas.
3. Nenhum segredo no código, no cliente ou nos logs; varredura de segredos e dependências sem
   achados críticos que bloqueiem a entrega.
4. Testes unitários para regras alteradas, testes de integração para contratos afetados e testes
   de segurança para riscos aplicáveis, todos executados com resultado registrado.
5. Documentação e configuração atualizadas na mesma mudança, quando afetadas.
6. Finalidade, minimização, proteção, retenção e exclusão verificadas para dados pessoais novos
   ou modificados.
7. Para deploy, separação de ambientes, CI/CD aprovado, configuração segura e plano de reversão.

Se um item não se aplicar, a revisão MUST registrar o motivo. Um item aplicável sem evidência
MUST impedir a conclusão da mudança. Falhas críticas de segurança e segredos expostos MUST ser
corrigidos antes de qualquer liberação; uma justificativa de prazo não constitui exceção.

## Governance

Esta constituição prevalece sobre especificações, planos, tarefas e convenções conflitantes do
projeto. Toda proposta de alteração MUST identificar a regra afetada, justificar a mudança,
avaliar impacto em trabalho existente e definir migração quando necessária. A pessoa responsável
pelo projeto MUST aprovar emendas antes da adoção. A versão segue SemVer: MAJOR para remoção ou
redefinição incompatível de princípio, MINOR para novo princípio ou ampliação material e PATCH
para esclarecimento sem mudança de obrigação. Toda revisão de funcionalidade e de entrega MUST
usar os critérios de conformidade acima e registrar evidências e exceções de não aplicabilidade.

**Version**: 1.0.0 | **Ratified**: 2026-11-25 | **Last Amended**: 2026-11-25
