# Ensaio de carga inicial — 27/11/2026

Ambiente local: Next.js 16 em modo `dev` no Windows, PostgreSQL 17 e Moto S3 em Docker. `npm run perf:local` criou 50 contas e sessões temporárias verificadas, aqueceu a rota de perfil e enviou 50 requisições simultâneas por rota. Depois registrou e confirmou 50 marcadores de exclusão de conta no ledger local, removeu as contas de teste e mediu o tamanho do banco. O script recusa hosts que não sejam `localhost` ou `127.0.0.1`.

| Operação | Amostras | p95 | Máximo | Meta local |
|---|---:|---:|---:|---:|
| `GET /me/profile` | 50 | 613 ms | 615 ms | < 1 s |
| `GET /me/progress` | 50 | 506 ms | 507 ms | < 1 s |
| `POST /me/suggestions` | 50 | 617 ms | 618 ms | < 2 s |
| Registrar e confirmar marcador S3 | 50 pares | 468 ms | 484 ms | Sem meta definida |

Após a primeira execução, o processo web ocupava 817,6 MiB de working set e 836,9 MiB privados. O PostgreSQL ocupava 40,56 MiB e o Moto 61,52 MiB (`docker stats --no-stream`). Na segunda execução, cujos p95 estão na tabela, o banco tinha 10.622.643 bytes. A primeira execução também ficou dentro das metas: p95 de 664 ms no perfil, 535 ms no progresso e 647 ms nas sugestões. As leituras de memória foram feitas **após** a carga, não representam pico. O servidor `dev` inclui compilação e instrumentação, portanto a memória não estima diretamente a instância de produção.

O custo monetário local de banco, web e ledger foi zero em serviços gerenciados; a execução consumiu recursos da máquina de desenvolvimento. O teste fez 100 escritas de objeto no emulador S3, além das leituras normais de autenticação e das consultas das rotas. Uma estimativa de custo de infraestrutura em nuvem ainda requer região, provedor, plano, retenção de backups, tráfego e política de marcadores aprovados. O ensaio não chama o provedor de IA.

As três rotas ficaram abaixo das metas de p95 neste ensaio. Antes de dimensionar ou liberar produção, repetir com build de produção, carga mista sustentada, coleta de pico de memória/CPU e preços contratados. O custo e os alertas reais de IA são um gate separado em `ai-cost.md`.
