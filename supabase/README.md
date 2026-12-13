# Área Supabase

Responsável: Lucas.
- migrations/: SQL versionado, incluindo políticas RLS.
- functions/: Edge Functions apenas quando necessárias.
- tests/: testes de autorização e isolamento.

Criar um projeto de desenvolvimento separado. Inicializar a CLI Supabase quando a equipe definir a configuração. Não aplicar migrações a produção sem revisão. Não armazenar dumps reais, senhas ou chaves secretas. O frontend atual continua demonstrativo até a integração ser aprovada.
