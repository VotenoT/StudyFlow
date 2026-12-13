# Arquitetura da Fase 0

| Caminho | Responsabilidade |
| --- | --- |
| `apps/web` | React, Vite, PWA, autenticação, painel e perfil |
| `apps/api` | Hono, segurança de transporte, autorização e integração WebAuthn |
| `packages/contracts` | Contrato HTTP v1 e esquemas Zod |
| `packages/core` | Entidades, política de papéis, limites, classificação de cotas e preparação do perfil |
| `packages/infra-cf` | D1/Drizzle, operações atômicas, gestão de expiração e migração inicial |
| `tests/e2e` e `tests/fixtures` | Chromium com autenticador virtual, inicialização reproduzível e D1 isolado |
| `docs/adr`, `docs/specs`, `docs/runbooks` | Decisões, especificações, evidências e operação |
| `.github/workflows` | CI com verificação de tipos, build, testes e dry-run |

## Contrato v1

| Método e caminho sob `/api/v1` | Contrato |
| --- | --- |
| GET `/health` | Prontidão da migração e D1 |
| POST `/auth/register/options` e `/auth/register/verify` | Iniciar por convite e concluir registro |
| POST `/auth/login/options` e `/auth/login/verify` | Passkey descobrível, desafio único e nova sessão |
| POST `/auth/logout` | Revogar sessão atual e expirar cookie |
| POST `/auth/passkeys/proof`, `/options`, `/verify` sob o mesmo prefixo | Provar chave atual, iniciar novo registro e adicionar chave |
| GET `/me` | Perfil da sessão atual |
| PATCH `/me` | Atualizar o próprio perfil com versão esperada e `Idempotency-Key` UUID v4 |
| GET `/admin/status` | Estado de cotas para administradores |
| POST `/admin/invitations` | Criar convite temporário de estudante |

Sucesso retorna `{ version: 1, data }`. Erros retornam `{ version: 1, error: { code, message, requestId } }`. Mutações usam JSON, origem exata e limite de corpo de 32 KiB. Endpoints de API usam `Cache-Control: no-store`. Semânticas incompatíveis exigem nova versão de contrato.

## Entidades e prazo de validade

| Entidade | Regra |
| --- | --- |
| Usuário | ID aleatório, nome fictício, papel e versão inicial 1. Máximo 10 no banco experimental. |
| Passkey | Relação N:1, chave pública, contador e ID. Até 8 por conta nesta implementação. |
| Convite | SHA-256 de 256 bits aleatórios, papel, uso único e 24 horas de validade. |
| Desafio | Gerado pelo SimpleWebAuthn, duração de 2 minutos, uso único, vinculado à finalidade. Adição de chave também vinculada à sessão. |
| Sessão | SHA-256 do token de 256 bits, expiração absoluta de 12 horas, revogação por remoção. |
| Idempotência | Aplicada à mutação de perfil por usuário, operação, chave e hash de conteúdo normalizado, por 10 dias. |
| Rate limit | Janela de 1 minuto, chave por origem protegida por HMAC, teto global e por origem. |
| Logs próprios | Agrupados por classe de evento e hora, 7 dias. |
| Snapshot de cota | Última medição agregada da conta, máximo de 1 hora de validade operacional. |

Os endpoints WebAuthn têm semântica de desafio de uso único. O logout já é naturalmente repetível. A emissão administrativa de convite é operacional e não possui replay de conteúdo. O código bruto é entregue uma vez à sessão administrativa. Gerar outro convite cria um código novo.

## Roadmap

Todos os módulos a seguir aparecem como Planejado na navegação: atividades pendentes, prazos e pesquisas, inteligência artificial, próxima aula e resumo antecipado, agenda e calendário, modo administrativo, automação assistida, álbum de fotos, checklist pessoal, sistema de ofensiva, horário das aulas, central de notificações, importação ICS e CSV, funcionamento offline parcial e integrações escolares. A emissão experimental de convites e a validação de papéis pertencem à fundação da autenticação.
