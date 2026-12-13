# ADR 001 — Fundação, autenticação e consistência

Status aprovado para implementação da Fase 0, com validação externa pendente. Os limites da missão permanecem vigentes.

- Um Worker Hono com Static Assets e API no mesmo domínio. Isso permite cookies de host, validação explícita de Origin, CSP restritiva e ausência de CORS.
- Passkeys com SimpleWebAuthn e verificação de usuário obrigatória. Aceitar somente atestação anônima `none` conforme solicitado ao autenticador reduz exposição do dispositivo. Mantêm-se os algoritmos padrão da biblioteca para emissão e validação. Uma chave adicional requer prova recente de uma chave existente, vinculada à sessão.
- D1 primário para sessões e escritas. Leituras simples com Drizzle, operações que dependem de guardas e resultados atômicos por SQL explícito. Migração SQL é a fonte de verdade do esquema.
- O registro consome o desafio em uma instrução independente. Falhas também encerram o desafio. Em novo fluxo, um lote transacional verifica e consome o convite, respeita a capacidade e cria usuário, passkey e sessão.
- Atualização de perfil usa versão otimista e registro idempotente persistente. O trigger aplica a atualização na mesma transação que o registro do resultado. Em replay, devolve a resposta original, incluindo a versão original.
- Logs próprios severamente minimizados em D1. A origem das cotas é um snapshot explícito do operador com os números oficiais completos da conta. O snapshot expira em uma hora para restringir operações opcionais em homologação se a coleta falhar.
- R2 reservado em desenvolvimento com emulação. A homologação declara uma lista de buckets vazia até aprovação de orçamento, subscrição e isolamento. A PWA oferece uma página pública de indisponibilidade, sem persistência de perfil.
- Unidades decimais adotadas para os limites de arquivo e álbum informados em MB e KB. Nenhuma mudança de limite foi aplicada. Alterações exigem novo ADR com justificativa e aprovação do responsável.

A capacidade criptográfica no Workers Free permanece um critério de QA. Se falhar, reavaliar operações que não sejam criptográficas e medir novamente. Se a meta continuar inviável, manter passkeys e suspender a liberação até decisão formal de arquitetura ou orçamento.

[WebAuthn](https://www.w3.org/TR/webauthn-3/) · [SimpleWebAuthn](https://simplewebauthn.dev/) · [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
