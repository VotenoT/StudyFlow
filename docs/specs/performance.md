# Relatório de desempenho

## Medição local

`npm run bench:local` inicia Wrangler/workerd com D1 sintético. O Playwright mede tempo decorrido entre o início do fetch e o JSON lido, com amostragem separada da operação WebAuthn feita no autenticador virtual. A tabela é gerada a partir da saída preservada em `docs/evidence/benchmark-local.json`. Amostra sequencial e pequena, com o primeiro acesso incluído.

| Operação | n | p50 (ms) | p95 (ms) |
| --- | ---: | ---: | ---: |
| `POST /auth/register/options` | 6 | 12 | 23,5 |
| `Chromium create` | 6 | 0,9 | 1,4 |
| `POST /auth/register/verify` | 6 | 14,7 | 23,2 |
| `POST /auth/logout` | 6 | 8,3 | 11,8 |
| `POST /auth/login/options` | 16 | 11 | 13,5 |
| `Chromium get` | 16 | 0,7 | 1,9 |
| `POST /auth/login/verify` | 16 | 14,1 | 16,2 |
| `GET /health` | 32 | 5,4 | 9,7 |
| `GET /me` | 32 | 5,7 | 10,7 |
| `PATCH /me` | 32 | 8,5 | 14,9 |

O emulador e a CLI podem omitir `rows_read` e `rows_written` faturáveis. Valores ausentes estão registrados como `null`. `changes`, se informado, apenas indica registros alterados pela instrução de amostra. Isso não mede custo por rota. A contagem de instruções planejadas em um caminho de sucesso é 4/8 para o início/fim do cadastro, 3/6 para o início/fim do login, 1 para leitura de perfil, 5 para atualização e 7–8 para o cron. A contagem inclui o lote e exclui sobrecargas internas de índices e triggers.

## Protocolo para homologação autorizada

1. Use Worker Free e D1 dedicado, hostname HTTPS estável e contas fictícias. Registre versão, região observada, dispositivo, navegador, tipo de credencial e horários UTC de cada janela.
2. Meça início e conclusão de registro/login, logout, leitura/atualização do perfil e cron. Separe arranques frios e chamadas aquecidas. Distribua cadastros por resets controlados da base sintética ou lotes isolados, respeitando o teto de dez contas e os limites de abuso.
3. Registre pelo menos 30 amostras por rota crítica quando houver capacidade. Dentro das cotas, faça amostras de operação sequencial e concorrência representativa. Capture status HTTP, latência cliente, wall time, CPU da invocação e percentual de 429/5xx. Use filtros de rota ou janelas dedicadas por cenário nos observáveis do Worker. O resultado agregado de CPU não valida uma rota individual.
4. Correlacione as janelas com métricas do D1 na conta e na instância. Registre deltas de linhas lidas/escritas, atividade de índices, tempo SQL e backlog de expiração. Se houver captura autorizada de `D1Result.meta`, exporte apenas contadores agregados. Inclua períodos de carga e execução de cron no mesmo calendário de cotas.
5. Critério de CPU: p95 de até 7 ms por rota crítica e ausência de erros por exceder 10 ms no ensaio. Verifique 10 ms para cron. Publique p50, p95, tamanho da amostra, D1 e falhas de recurso. Se falhar, primeiro reduza overhead de dependências, chamadas e consultas. Se persistir, mantenha os controles criptográficos e suspenda a liberação até decisão formal.

Resultados Cloudflare remotos pendentes: CPU, latência externa, D1 faturável, taxa de erros de recursos e desempenho de autenticadores físicos. Esta entrega não executou homologação remota.

[Workers CPU e limites](https://developers.cloudflare.com/workers/platform/limits/) · [Workers Metrics](https://developers.cloudflare.com/workers/observability/metrics/) · [D1 Metrics](https://developers.cloudflare.com/d1/observability/metrics-analytics/)
