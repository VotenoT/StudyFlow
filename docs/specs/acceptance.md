# Matriz de aceitação para VR — QA

| Critério | Evidência | Estado |
| --- | --- | --- |
| Monorepo, TypeScript estrito e Core independente | `npm run typecheck`, build do Core e do Vite, workspaces e migrations D1 | Verificado localmente |
| Stack Cloudflare e custo zero | Worker Hono, Static Assets, D1 local e R2 emulado, configuração com R2 remoto desabilitado e dry-run | Configuração verificada, ativação remota pendente |
| Passkeys, convite, desafios e revogação | Chromium com autenticador virtual e workerd, incluindo expiração, replay, user verification, concorrência e cookie revogado | Verificado localmente |
| Múltiplas passkeys | Segunda chave requer prova e faz login após sair | Verificado localmente |
| RBAC e isolamento | Duas contas sintéticas com a mesma chave de idempotência, consulta isolada e acesso administrativo rejeitado | Verificado localmente |
| Validação e rate limit | Status 400, 403, 413 e 429 e envelope v1 | Verificado localmente |
| Idempotência por 10 dias | Hash do conteúdo normalizado, escopo de usuário/operação/chave, escrita concorrente, replay e reutilização após expiração | Verificado localmente |
| Interface e PWA | Login, painel, perfil, menu responsivo, manifesto, service worker e página de indisponibilidade offline | Verificado no Chromium local |
| Logout e dados locais | Revogação com replay do cookie anterior recusado, limpeza de Web Storage, IndexedDB e cache privado | Verificado no Chromium local |
| Sanitização e retenção | Eventos fixos, credencial fictícia de teste ausente da resposta e do log capturado, cron local com expiração | Verificado localmente |
| Cobertura do Core | Vitest, meta ≥ 80% nas quatro métricas | Verificado localmente |
| GitHub Actions | Workflow de validação e dry-run incluído no código | Execução hospedada pendente de repositório |
| Prevenção de cotas | Snapshot, aviso a partir de 70%, restrição a partir de 90%, bloqueio por snapshot vencido em homologação | Regras verificadas localmente, coleta real pendente |
| CPU p95 ≤ 7 ms e teto efetivo de 10 ms | Protocolo de benchmark remoto com CPU, latência e D1 | Pendente de homologação autorizada |
| Privacidade, recuperação e exclusão | Runbook com retenção, Time Travel, LGPD e ECA Digital | Documentado, parecer jurídico pendente antes do piloto real |
| Fase 1 | Revisão independente e aprovação formal | Fechada até aprovação |

## Limitações de operação

- Adaptação móvel verificada por viewport, com WebAuthn em autenticador virtual Chromium. Validar armazenamento, instalação e chaves físicas em Android e iOS reais.
- A medição local não estabelece CPU, duração ou consumo diário do plano Free em produção. D1, rate limits e cron ocupam cotas compartilhadas.
- Quotas dependem de dados oficiais da conta, inseridos manualmente nesta fase. R2 remoto permanece desabilitado.
- Retenção física depende da execução do cron ou da recuperação manual durante falhas. D1 Time Travel pode reter estado histórico.
- Recuperação de conta fictícia é operacional. Uma recuperação real requer revisão formal.
- A PWA só mostra a página pública de indisponibilidade quando offline. A fila e funcionalidades offline do roadmap estão planejadas.

## Encaminhamento

Pacote preparado para revisão do VR — QA. Reproduzir o workflow local e validar a arquitetura, o comportamento WebAuthn e as retenções. Confirmar em ambiente autorizado o p95 de CPU por rota, a latência externa e o consumo D1, com registro de falhas por recursos. Registrar parecer e evidências da auditoria antes de decidir qualquer avanço para a Fase 1. A publicação e o uso de estudantes reais dependem dos seus critérios próprios.
