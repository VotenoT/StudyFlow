# Relatório de testes

Ambiente: Node.js 24.24.0, TypeScript estrito, Vitest 4.1.12 e Chromium 158.0.8127.0 com Playwright 1.66.0. O navegador usou autenticador virtual CTAP2 com credenciais descobríveis. O Worker rodou no workerd local do Wrangler 4.173.1 com D1 isolado e convites efêmeros.

## Cobertura e escopo

| Métrica Core | Resultado |
| --- | --- |
| Instruções | 100%, 12/12 |
| Ramos | 100%, 9/9 |
| Funções | 100%, 4/4 |
| Linhas | 100%, 9/9 |

14 testes unitários executam as regras de papel, limite, versões, normalização e fronteiras da classificação de cota. A exigência de 80% é aplicada de forma independente às quatro métricas.

Os 11 testes E2E passaram. As evidências incluem cadastro e login, prova do usuário, desafio expirado, desconhecido ou reutilizado, revogação retornando 401 mesmo com o cookie anterior, chave secundária, RBAC, isolamento, concorrência de perfil e convite, idempotência, validação de corpo e origem, limite de dez contas, abuso, cota de 70/90%, retenção de logs, responsividade, manifesto e PWA, dados locais e disponibilidade offline pública. As verificações são reproduzíveis via `npm run check`. O dry-run de homologação foi aprovado. O Wrangler avisou que o R2 local não é herdado, conforme o isolamento planejado. Os resultados locais constam em `docs/evidence/`.

A validação em dispositivos físicos, a execução do workflow no GitHub e o desempenho Cloudflare remoto permanecem pendentes.
