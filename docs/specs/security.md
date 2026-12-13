# Relatório de segurança da Fase 0

Escopo: revisão do código entregue, build local, dependências de execução e testes em uma instância sintética de Chromium/workerd/D1 local.

| Risco | Controle e evidência |
| --- | --- |
| Reutilização de convite e desafio | Consumo atômico do desafio e lote de cadastro que verifica o convite e a capacidade. Concorrência do convite e desafio expirado, desconhecido, trocado e reutilizado cobertos em teste. |
| Credencial dos usuários | SimpleWebAuthn valida RP ID, origem, desafio e verificação do usuário. A configuração pede passkeys descobríveis e atestação `none`. Só a chave pública e dados técnicos mínimos ficam no D1. |
| Sequestro e persistência de sessão | Cookie `__Host-studyflow` Secure, HttpOnly, SameSite=Strict, escopo raiz, token de 256 bits e expiração absoluta de 12 h. O token obtido antes do logout é rejeitado após a revogação. Nova passkey exige uma prova da conta com chave existente. |
| CSRF e entrada inválida | Origem exata, checagem de Fetch Metadata quando presente, Zod em mutações e limite de 32 KiB. A API rejeita falta de Origin nas mutações, JSON malformado, tipo de conteúdo inadequado e corpo excessivo. |
| Acesso cruzado | A identidade vem da sessão. A consulta e a alteração de perfil são limitadas ao proprietário. RBAC nega rotas administrativas ao papel estudante. |
| Abuso | Rate limit por janela e origem pseudonimizada, além de teto global. Homologação exige secret HMAC e host configurado. O limite por IP pode afetar testadores na mesma rede e a cota é compartilhada no plano gratuito. |
| Concorrência | Lotes transacionais para convite, sessão e atualização de perfil. Atualizações concorrentes usam versão otimista. Resposta e mutação idempotente ocorrem juntas. |
| Dados sensíveis no navegador | API `no-store`, perfil e convites em memória e Service Worker restrito a uma página pública de indisponibilidade. Logout testa revogação e ausência de dados locais. Passkeys mantidas no autenticador continuam acessíveis para o próximo login. |
| Exposição em logs | Eventos D1 limitados a quatro classes fixas e um bucket de hora. Sem conteúdo, token, IP, payload, stack trace ou identificação de estudante no log próprio. Erros contêm referência aleatória para o usuário. Teste de resposta e log do Wrangler com segredo sintético. |
| Dependências | Lockfile versionado. `npm audit --omit=dev` retornou zero alertas no registro durante a verificação. A presença de avisos futuros depende dos advisories publicados. |
| Custos e publicação | R2 remoto desabilitado. Nenhum deploy executado. Pipeline valida e faz dry-run. |

A documentação de recuperação cobre uso de passkey secundária e perda de todas as chaves fictícias. Antes de um piloto real, formalizar exclusão, recuperação, acesso operacional e avaliação jurídica. Revisar a utilização de D1 sob tráfego hostil e o compartilhamento de cota com outras aplicações da conta. Homologação com HTTPS real, passkeys de dispositivos físicos e telemetria da Cloudflare permanece pendente. Em navegadores que não permitem enumerar IndexedDB a interface informa que a limpeza não pôde ser verificada.

[SimpleWebAuthn](https://simplewebauthn.dev/) · [WebAuthn](https://www.w3.org/TR/webauthn-3/) · [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/)
