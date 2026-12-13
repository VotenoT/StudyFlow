# Cloudflare + Supabase — plano de integração

A aplicação atual é uma demo local. Este documento define a arquitetura futura, não uma integração já operacional.

Cloudflare: frontend React, API Worker, validação de entrada, automações e notificações.
Supabase: PostgreSQL como fonte de verdade, Auth, Storage privado e RLS.
O Worker repassa o JWT do usuário às operações Supabase com chave publicável, preservando RLS. Valide tokens e autorização no servidor; não confie em papéis enviados pelo cliente. Chaves privilegiadas ficam exclusivamente em secrets do servidor, apenas para tarefas administrativas indispensáveis.
Não duplique os mesmos dados em D1. Use projetos/Workers de homologação separados da produção.

## Contrato inicial proposto
- /api/v1/tasks: GET/POST; /api/v1/tasks/:id: PATCH
- /api/v1/events: GET/POST
- /api/v1/checklist: GET/POST
- /api/v1/lessons: GET
- /api/v1/photos: GET, upload autorizado via Storage
- Identificadores UUID, datas ISO 8601 UTC, respostas JSON, erros 400/401/403/404/409/429/500 conforme o caso.
- Contratos finais devem ser revisados pelos dois antes da implementação.
- CMSP: somente acesso autorizado; manter dados simulados até validação.

## Critérios de integração
Login real, isolamento entre contas testado, RLS em todas as tabelas expostas, Storage privado, migrações versionadas, autorização administrativa no servidor, testes negativos, build aprovado e revisão mútua. Nenhuma migração de produção automática nesta fase.
