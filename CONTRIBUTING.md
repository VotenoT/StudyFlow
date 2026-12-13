# Colaboração no StudyFlow

- Kaio: Cloudflare, interface em src/, public/, Workers e automações.
- Lucas: Supabase, migrações, Auth, Storage e políticas RLS em supabase/.
- Ambos: contratos de API, testes e revisão de segurança.

## Fluxo
1. Clone o repositório após aceitar o convite.
2. Execute npm ci e npm run dev (Node >=22).
3. Sincronize sua branch dev-cloudflare ou dev-supabase com main antes de iniciar. Prefira branches curtas por tarefa (feat/cloudflare-..., feat/supabase-...).
4. Execute npm run check e npm run build; rode os testes de navegador descritos no README quando aplicável.
5. Abra PR para main e solicite revisão do outro desenvolvedor. Não faça push direto, force push ou deploy de produção sem acordo.
6. Após merge, sincronize as branches de desenvolvimento.

Use apenas dados fictícios em desenvolvimento. Não publique credenciais, tokens, dados escolares ou fotos reais. Configure ambientes de teste separados. Nunca compartilhe contas pessoais ou chaves administrativas.
