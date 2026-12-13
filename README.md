# StudyFlow
React + Vite + TypeScript. npm ci; npm run build; npm run deploy:production.

## Administração global
O Worker usa um Durable Object SQLite. Configure no Cloudflare os secrets ADMIN_CODE (o código combinado entre administradores) e ADMIN_PASSWORD (senha aleatória forte, mínimo 20 caracteres). Nunca inclua os valores no Git. O Admin fica bloqueado sem ambos. Na aba Admin, informe código e senha. Edite as abas e clique em Publicar para todos. Os estudantes atualizam conteúdo a cada 30 segundos. O limite de cada publicação é 900 KB, incluindo imagens. Não há migração automática de fotos/dados locais antigos.

Checklist, favoritos, progresso e leituras são locais ao navegador; ainda não existe autenticação individual ou sincronização pessoal entre aparelhos. A IA e CMSP continuam demonstrativos. O álbum é visível a qualquer visitante: não publique imagens pessoais sem autorização. Não use perfis fictícios como autenticação. Para testes locais completos use wrangler dev após build e secrets em .dev.vars (ignorado pelo Git). Vite sozinho não fornece API.
