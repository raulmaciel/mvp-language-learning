<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Versionamento e apresentação do projeto

- Trabalhe na branch da feature para mudanças do Spec Kit.
- Agrupe cada etapa funcional em um commit pequeno e compreensível para quem avalia o projeto. Use Conventional Commits (`feat:`, `test:`, `fix:`, `docs:`) e descreva o resultado alcançado.
- Execute os testes pertinentes antes de cada commit. Inclua no commit apenas os arquivos da etapa; confira o diff e a lista staged antes de confirmar.
- Faça push da branch após cada commit aprovado pelos testes. Se `origin` não estiver configurado, peça a URL do repositório antes do primeiro push.
- Nunca versione segredos, `.env` ou `.env.local`. `.env.example` pode ser versionado somente com valores fictícios. Não inclua mudanças alheias à etapa.
- Ao concluir uma sequência, apresente os commits, testes executados e o link da branch ou PR. Mantenha o README atualizado com as decisões relevantes.
