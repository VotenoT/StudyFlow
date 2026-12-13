# Deploy direto em produção

Destino: [StudyFlow](https://studyflow.kaio2511henrique.workers.dev/). O ambiente local é independente. O piloto com dados reais segue sujeito ao parecer jurídico.

1. No Cloudflare, crie ou selecione o D1 exclusivo do StudyFlow. Configure o ID em `STUDYFLOW_D1_DATABASE_ID` nas variáveis **de build**. Configure `STUDYFLOW_D1_DATABASE_NAME` se usar um nome diferente de `studyflow-production`.
2. No Worker **studyflow**, configure o secret de runtime `RATE_SECRET` com 32 bytes aleatórios em hexadecimal. O comando de deploy verifica sua existência sem imprimir seu valor.
3. Em Workers Builds, conecte `VotenoT/StudyFlow` à branch `main` e use a raiz do repositório. Deixe o comando de build vazio e use `npm run deploy:production` como comando de deploy. A credencial do build precisa ler secrets do Worker, aplicar migrações no D1 e publicar Workers. O comando compila o frontend, aplica a migração e publica a API e o frontend. R2 remoto fica desativado.
4. Confira `/api/v1/health` e a raiz. Para o cadastro, gere um convite fictício pelo procedimento operacional e atualize a medição de cotas conforme o runbook de cotas.
