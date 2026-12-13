# Homologação e cotas

Use conta Cloudflare Workers Free, D1 exclusivo, domínio HTTPS dedicado sob controle do projeto e somente identidades fictícias. Registre o domínio e o RP ID definitivo da homologação antes de criar passkeys. Trocar o RP ID exige recadastrar credenciais. O domínio de exemplo `studyflow-homolog.example.invalid` e o ID D1 reservado são intencionais.

## Preparação com autorização do responsável

1. Confirme que a zona e o D1 são exclusivos de homologação. Preencha `env.staging.routes`, `APP_ORIGIN`, `RP_ID` e `database_id` com os valores autorizados. Mantenha o RP ID igual ao host e `workers_dev` e `preview_urls` desativados.
2. Gere `RATE_SECRET` com `node -p "require('node:crypto').randomBytes(32).toString('hex')"` em um ambiente controlado. Adicione-o como secret da homologação pelo Cloudflare antes de permitir acesso. A saída contém um segredo e deve ficar no canal operacional autorizado.
3. Execute o dry-run e revise os bindings. Após autorização, aplique as migrations ao D1 remoto de homologação com `npx wrangler d1 migrations apply studyflow-homolog --env staging --remote` e prepare o convite administrativo no D1. Gere 32 bytes aleatórios em hexadecimal e calcule o SHA-256 da representação textual. Grave somente o hash, uma data de expiração de até 24 horas em ms UTC e `role='admin'` em `invitations`. Entregue o código pela via privada.
4. Após a autorização específica de deploy em homologação, use `npx wrangler deploy --env staging`. Confirme a URL, o certificado, os cabeçalhos e os limites. Configure agendamento de verificação de cota e execute a bateria de desempenho antes de solicitar liberação.
5. Retire a rota e pause a homologação se houver incidente ou esgotamento persistente de recursos. Em suspeita de sessão comprometida, revogue as sessões afetadas no D1 e documente a operação.

## Limites confirmados para referência

| Recurso | Cloudflare Free ou franquia | Política StudyFlow |
| --- | --- | --- |
| Workers | 100.000 solicitações/dia e 10 ms de CPU por requisição HTTP e cron | p95 de até 7 ms por rota crítica e monitoramento de 1102 |
| D1 | 5 milhões de linhas lidas/dia, 100 mil escritas/dia, 5 GB por conta e 500 MB por banco Free | Dez contas e checagem de leitura, escrita e ocupação |
| R2 Standard | 10 GB-mês, 1 milhão de operações classe A e 10 milhões classe B/mês dentro da franquia | R2 remoto desabilitado. Álbum futuro 100 MB/usuário e 2 MB/foto |
| Arquivo de importação | Capacidade do módulo futuro | 256 KB |
| Fila offline futura | Fora da Fase 0 | 7 dias |

O R2 exige subscrição e o excedente pode ser cobrado. A configuração fornecida usa apenas R2 emulado. Não habilite um bucket remoto sem verificar todo o plano de custo zero. Assets estáticos são servidos primeiro fora de `/api`. Revisar as páginas oficiais antes de qualquer ativação.

[Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Static Assets](https://developers.cloudflare.com/workers/static-assets/) · [Preço D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Limites D1](https://developers.cloudflare.com/d1/platform/limits/) · [R2](https://developers.cloudflare.com/r2/pricing/) · [Ativação R2](https://developers.cloudflare.com/r2/get-started/)

## Monitoramento de cotas

A cada 30 minutos durante o uso experimental, obtenha do painel Cloudflare o consumo agregado da conta na janela de cobrança aplicável. Calcule o maior percentual entre Workers, D1 e, se futuramente autorizado, R2. Para D1 use o maior entre a ocupação total, a ocupação do banco e os contadores diários de leitura/escrita. Use `npm run quota:sql -- caminho/medicao.json` para gerar um SQL de atualização. Revise e aplique somente no D1 de homologação autorizado. A operação local e o dry-run dispensam credenciais.

A partir de 70%, `/api/v1/admin/status` retorna aviso e o cron registra `quota_warning` na primeira observação da hora. A partir de 90% a API restringe edição de perfil, criação de convites e adição de passkeys. A autenticação, leitura e revogação continuam disponíveis enquanto a plataforma tiver capacidade. Ausência de medição válida (mais de 1 hora) restringe operações opcionais em homologação. A entrega de alerta ao operador depende da consulta ao painel ou da integração aprovada de coleta, ainda pendente. O relógio e a janela diária da Cloudflare são a referência da medição. Em 90% revise o tráfego agregado e aplique contenção na borda ou pause o ambiente se necessário.

O cron de limpeza roda a cada cinco minutos e usa lotes limitados por tabela. Inspecione contagens de itens expirados e erros do Worker. Se houver atraso, execute a limpeza autorizada em lotes no D1 de homologação e investigue o consumo antes da retomada. A recusa de itens expirados no caminho de leitura é imediata. O limite gratuito é agregado e o rate limiter da aplicação também consome D1.
