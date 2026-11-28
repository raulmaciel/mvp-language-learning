# Aprendizado autodidata de idiomas

MVP em Next.js, TypeScript e PostgreSQL. As jornadas de perfil, estudo, conteúdo, revisão, prática, ajuda opcional de IA e progresso estão implementadas na branch da feature. A liberação para dados reais depende dos gates descritos em `specs/001-aprendizado-autodidata-idiomas/security.md`.

## Fluxo Git

`main` guarda a base estável do novo MVP; `dev` reúne etapas implementadas e testadas. Cada mudança continua em uma branch de feature, com commits pequenos e testes pertinentes. Abra PR da feature para `dev` após revisão e, quando os gates de liberação estiverem completos, PR de `dev` para `main`. O histórico anterior, independente deste MVP, foi preservado em `archive/pre-mvp-root`.

## Ambiente local

1. Instale Node.js 24 LTS, npm e Docker com o daemon ativo.
2. Copie `.env.example` para `.env.local` e substitua os valores de desenvolvimento se necessário. Os valores do exemplo são locais e não devem ser usados em produção.
3. Execute `npm ci` e `docker compose up -d db mail ledger`.
4. Execute `npm run db:migrate`. O script carrega `.env.local` e usa a credencial de migração. A aplicação usa somente `DATABASE_URL`, com o papel sem DDL.
5. Execute `npm run ledger:prepare` para criar o bucket local de testes e depois `npm run dev`. O Mailpit de desenvolvimento abre em `http://127.0.0.1:8025`.

Abra `http://localhost:3000`, crie uma conta e confirme o email no Mailpit. Entre, salve nível, objetivo e interesses em **Perfil**, e escolha uma duração em **Estudar**. A sugestão inicial é uma instrução fixa de escrita ligada ao primeiro interesse. A tela mostra o tempo efetivo acumulado ao interromper e retomar. O rascunho escrito nesta primeira jornada fica apenas na página; persistência da produção escrita pertence à jornada de prática posterior.

O teste E2E usa Chrome instalado localmente; no CI usa Chromium do Playwright. Execute `npm run test:e2e` com banco e Mailpit ativos.

O catálogo curado usa `/api/v1/materials` e `/api/v1/lexicon` para consultas autenticadas com filtros e paginação. Publicação é feita apenas pelo serviço de domínio para `catalog_admin`, após validação de fonte, acesso e direitos de reprodução. `src/db/seeds/catalog-fixtures.ts` gera conteúdo fictício para testes de cobertura; não publica obras reais. Os [32 slots candidatos e suas pendências de direitos](docs/catalog-rights.md) aguardam revisão individual e aprovação de publicação, assim como as 160 entradas lexicais reais.

O serviço `ledger` do Compose usa Moto, um emulador S3 efêmero apenas para testes locais; seus marcadores não sobrevivem à recriação do contêiner. Para produção, configure um bucket S3 privado e persistente separado do backup do banco, com criptografia e permissão restrita de leitura, listagem e escrita. Nunca use o bucket de dados restaurado com o PostgreSQL.

Em **Conteúdo**, é possível registrar links externos sem baixar a obra e consultar o catálogo curado quando houver materiais publicados com direitos revisados. Em **Itens**, a mesma expressão normalizada reutiliza um item e preserva contextos de origens diferentes. A exclusão seletiva só conclui após registrar um marcador no ledger externo.

Em **Revisões**, escolha um item salvo para criar um cartão. A fila mostra cartões vencidos; a opção de revisão manual permite praticar antes do vencimento sem alterar a data agendada. As respostas Novamente, Difícil, Bom e Fácil usam intervalos determinísticos de 1, 3, 7, 14 ou 30 dias. O histórico mostra a data anterior e a próxima data, inclusive para práticas manuais.

Em **Escrita**, um texto livre ou desafio opcional cria a primeira versão. Cada novo salvamento guarda outra versão sem substituir as anteriores. Em falha de rede, o editor mantém o rascunho e permite repetir o mesmo pedido. Itens salvos aparecem como sugestões opcionais. A exclusão depende do ledger externo.

Em **Leitura** e **Escuta**, selecione um material curado ou link pessoal, registre a sessão com compreensão e dificuldade e salve palavras ou chunks com contexto. A leitura oferece perguntas genéricas opcionais quando restarem pelo menos dois minutos. Em **Fala**, o shadowing exige áudio publicado para esse fim; a gravação da própria voz é opcional e permanece no dispositivo. Negar acesso ao microfone não impede concluir a prática. Os materiais do catálogo de teste são fictícios e não trazem arquivos de áudio reais.

A **Ajuda opcional da IA** começa desativada (`AI_MODE=disabled`). Para habilitá-la em um ambiente aprovado, configure `AI_API_KEY`, `AI_MODEL` e os preços verificados por milhão de tokens de entrada e saída; o servidor usa a API Responses sem armazenamento no provedor (`store: false`). Cada pedido reserva custo antes da chamada, respeitando inicialmente 10 pedidos por pessoa ao dia e US$ 25 por mês no total. Respostas para repetição idempotente ficam no banco por até 30 dias e exigem limpeza periódica; auditoria não guarda prompts nem textos. A abertura real depende da validação operacional de custo e privacidade.

Em **Progresso**, o painel soma o tempo efetivo das sessões uma vez por registro, separa habilidades e apresenta totais por dia e semana no fuso do perfil. Mostra atividades concluídas, itens em estudo, revisões pendentes e histórico de sessões. Metas semanais podem ser ajustadas sem alterar o histórico; em **Perfil**, também é possível atualizar a duração de uma janela existente.

Em **Privacidade**, confirme a senha para baixar um JSON dos dados pessoais ou excluir a conta. A prova de senha gera um token de uso único válido por cinco minutos e restrito à ação escolhida. A exportação não inclui senha, tokens de sessão nem tokens de verificação. A exclusão só é concluída depois de registrar o marcador no ledger externo, remover os dados ativos e confirmar o marcador. A restauração de backup anterior a exclusões ainda requer o replay operacional antes de liberar o serviço.

Em telas pequenas, a navegação pode ser percorrida horizontalmente. O primeiro foco do teclado oferece um atalho para o conteúdo. Materiais de áudio curados exibem transcrição quando disponível; as práticas continuam mostrando uma mensagem de erro acessível se o registro falhar.

Para verificar uma restauração, mantenha o ambiente restaurado isolado da aplicação e da rede pública, aplique as migrações no banco restaurado, defina `RESTORE_DATABASE_URL` pela gestão de segredos e execute `./scripts/restore-verification.ps1 -RestoreId <identificador-do-backup> -ExpectedMarkers <contagem-independente> -IsolationConfirmed`. O destino deve ser diferente do banco ativo e não pode ter outras conexões. O comando compara a contagem antes de alterar dados, relê todos os marcadores externos, inclusive os já concluídos, reaplica exclusões e retorna erro se o ledger falhar. Só reabra o serviço depois de registrar o resultado, conferir as contagens e aprovar a verificação operacional. Não execute o replay contra o banco ativo. `npm run privacy:restore-drill` repete localmente o ensaio com dois bancos temporários, backup sintético e bucket separado no Moto; não substitui a restauração de um backup operacional. `npm run privacy:purge` remove concessões e sessões expiradas, verificações vencidas, respostas e auditorias de IA antigas e limites de abuso fora da janela; agende-o em produção somente após aprovação dos prazos de retenção propostos.

## Verificações

```powershell
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run test:security
npm run test:e2e
npm run build
```

O roteiro completo das jornadas e gates de liberação está em [quickstart.md](specs/001-aprendizado-autodidata-idiomas/quickstart.md). Migrações são arquivos SQL versionados em `src/db/migrations/`; `db:migrate` aplica apenas arquivos novos e rejeita alterações em arquivos já aplicados. Nunca execute `drizzle-kit push` em produção.

`npm run perf:local` repete um ensaio de 50 sessões temporárias e apaga as contas de teste ao final. Resultados e limites da medição estão em [performance.md](docs/validation/performance.md).

## Operação, rollback e liberação

Em cada implantação, aplique migrações novas com a credencial de migração e registre o commit publicado. O papel da aplicação não executa DDL. Para reverter código, recoloque o commit anterior da aplicação; as migrações não têm `down` automático. Para reverter dados, restaure um backup em ambiente isolado, reaplique todos os marcadores do ledger e valide o resultado antes de expor o serviço. Uma restauração diretamente no banco ativo pode reintroduzir dados excluídos.

A liberação permanece bloqueada: faltam revisão jurídica do inventário e retenção, catálogo real licenciado, custo e alertas reais de IA, restauração isolada de um backup operacional e pesquisa moderada. O ensaio de restauração com dados sintéticos passou; resultados e limites constam em [release-evidence.md](docs/validation/release-evidence.md). O catálogo local usa apenas fixtures fictícias, a IA real está desligada e a carga medida foi no servidor de desenvolvimento.
