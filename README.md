# Aprendizado autodidata de idiomas

Base do MVP em Next.js, TypeScript e PostgreSQL. As jornadas de produto começam após as fases Setup e Foundational.

## Ambiente local

1. Instale Node.js 24 LTS, npm e Docker com o daemon ativo.
2. Copie `.env.example` para `.env.local` e substitua os valores de desenvolvimento se necessário. Os valores do exemplo são locais e não devem ser usados em produção.
3. Execute `npm ci` e `docker compose up -d db mail`.
4. Execute `npm run db:migrate`. O script carrega `.env.local` e usa a credencial de migração. A aplicação usa somente `DATABASE_URL`, com o papel sem DDL.
5. Execute `npm run dev`. O Mailpit de desenvolvimento abre em `http://127.0.0.1:8025`.

As exclusões pessoais permanecem indisponíveis enquanto `DELETION_LEDGER_MODE=disabled`. Para habilitá-las, configure um bucket privado separado do backup do banco, com criptografia e permissão restrita de leitura, listagem e escrita. Nunca use o bucket de dados restaurado com o PostgreSQL.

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
