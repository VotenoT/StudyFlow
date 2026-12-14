# StudyFlow
React + Vite + TypeScript. npm ci; npm run build; npm run deploy:production.

## Administração global
O Worker usa um Durable Object SQLite. Configure no Cloudflare os secrets ADMIN_CODE (o código combinado entre administradores) e ADMIN_PASSWORD (senha aleatória forte, mínimo 20 caracteres). Nunca inclua os valores no Git. O Admin fica bloqueado sem ambos. Na aba Admin, informe código e senha. Edite as abas e clique em Publicar para todos. Os estudantes atualizam conteúdo a cada 30 segundos. O limite de cada publicação é 900 KB, incluindo imagens. Não há migração automática de fotos/dados locais antigos.

Checklist, favoritos, progresso e leituras são locais ao navegador; ainda não existe autenticação individual ou sincronização pessoal entre aparelhos. A IA e CMSP continuam demonstrativos. O álbum é visível a qualquer visitante: não publique imagens pessoais sem autorização. Não use perfis fictícios como autenticação. Para testes locais completos use wrangler dev após build e secrets em .dev.vars (ignorado pelo Git). Vite sozinho não fornece API.


## Supabase — piloto isolado (não pronto para produção)
O modo experimental fica desativado por padrão. Use um Worker de homologação independente, sem dados reais. A interface principal e o Durable Object permanecem legados; não há migração automática, nem integração do álbum com o frontend. Não habilite em produção.

1. Crie um projeto Supabase de teste. Execute a migration em supabase/migrations/202612140001_foundation.sql uma vez (SQL Editor ou CLI). Revise políticas existentes no Storage antes de utilizar um projeto não vazio.
2. Desabilite cadastro público; crie usuários de teste com e-mail confirmado pela área Auth. Insira os UUIDs autorizados em public.sf_members pelo SQL Editor, papel student por padrão. Não atribua admin por metadados do usuário. A política de Storage exige aal2 para inserir/remover; MFA ainda não está integrado na interface.
3. Configure SUPABASE_URL (https://<project-ref>.supabase.co), SUPABASE_PUBLISHABLE_KEY (sb_publishable_...) e SUPABASE_PILOT=true somente no Worker de teste. Nenhuma secret/service_role key é necessária.
4. Teste via HTTPS no mesmo domínio. POST /api/supabase/login (JSON email/password), GET /api/supabase/session, GET /api/supabase/personal, PUT /api/supabase/personal (objeto JSON), POST /api/supabase/logout. Sessões usam cookie HttpOnly, Secure, SameSite=Strict, sem refresh e com duração máxima de 15 minutos; logout limpa cookie, JWT copiado pode continuar válido até expirar. Requisições mutáveis exigem Origin do próprio site.
5. Teste usuário A e B, anônimo, usuário sem membership, tentativa de alterar papel, tentativa de ler dados de outro usuário via REST, acesso direto ao bucket e admin sem aal2. Ative rate limiting de login por IP e confirme os limites Auth antes de qualquer uso externo. Não guarde dados reais de estudantes enquanto os testes não estiverem aprovados.
6. Pendências: integração de login e sincronização com App, MFA e recuperação de senha, controle de concorrência (o piloto usa último escritor), migração de dados globais, desativação das rotas legadas, Storage UI e autorização por turma, testes com instância real e revisão de privacidade. Não mescle como solução final de autenticação.

Referências: https://supabase.com/docs/guides/auth e https://supabase.com/docs/guides/database/secure-data
