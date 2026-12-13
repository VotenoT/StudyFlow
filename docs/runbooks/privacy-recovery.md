# Recuperação, privacidade e exclusão

## Recuperação de conta

1. A pessoa responsável pelo teste entra com uma passkey secundária já vinculada e adiciona outra após prova pela passkey atual. A equipe revoga sessões e remove a chave perdida por ID no D1 de homologação, depois de validar a conta fictícia por canal autorizado.
2. Se todas as chaves tiverem sido perdidas, encerre as sessões, preserve a trilha operacional mínima, remova a conta fictícia conforme o procedimento abaixo e forneça um novo convite. Não há resgate de conta por senha, e-mail, perguntas ou código.
3. Para um futuro piloto real, o titular deve ter um mecanismo de recuperação previamente aprovado, com verificação proporcional, registro de autorização e revogação de chaves e sessões anteriores. A recuperação real depende de parecer jurídico e revisão de segurança.

## Dados e prazos

A Fase 0 usa pseudônimos inventados. D1 armazena identificadores aleatórios, credenciais públicas, hashes, estado do perfil e controle de requisições. O segredo de autenticação fica no autenticador. Acessos podem produzir cotas e métricas agregadas do provedor. O aplicativo usa HMAC de IP por minuto para abuso e mantém apenas o identificador derivado até a limpeza da janela. A PWA guarda somente a página pública de indisponibilidade e sua folha de estilos. Dados do perfil e códigos exibidos vivem em memória. Logout revoga a sessão atual, limpa e verifica os armazenamentos do domínio nas plataformas com suporte. O checkout de dados de perfil do Core fica em idempotência por 10 dias. O log operacional próprio expira em 7 dias, com remoção por cron ou intervenção operacional quando houver falha de infraestrutura.

## Exclusão e restauração

1. Resolva o ID exato da conta sintética em ambiente autorizado. Pare o acesso da conta e revogue as sessões. Registre o pedido sem replicar conteúdo.
2. Em lote transacional no D1 de homologação, remova desafios que referenciem esse ID, convites já reivindicados pela conta e o usuário. A chave estrangeira remove passkeys, sessões e idempotência. Inspecione as contagens para verificar a exclusão. Os logs agregados, sem ID de usuário, expiram no ciclo normal.
3. D1 Free oferece Time Travel de até 7 dias. Exclusões na base ativa podem continuar recuperáveis nessa janela. Não gere backups exportados rotineiros na Fase 0. Após restauração autorizada, reaplique as exclusões registradas antes de habilitar tráfego. Se um snapshot manual for aprovado em trabalhos futuros, documente o prazo, o acesso, o local e a data de destruição, além da eventual cópia R2.
4. Encerre o registro operacional após confirmar a exclusão na base ativa, o prazo residual de recuperação e a conclusão do ciclo aplicável. Antes do piloto, estabeleça canal de titular, responsabilidades, contrato do fornecedor, procedimento de incidente e prazo de guarda jurídico. Preserve as informações obrigatórias conforme parecer autorizado.

## Revisão jurídica antes do piloto

Validar finalidade e minimização, fundamento jurídico, melhor interesse de crianças e adolescentes, transparência por idade, consentimento quando aplicável, exercício de direitos, avaliação de impacto, operação internacional do provedor, proteção por padrão e os requisitos aplicáveis do ECA Digital. Validar a aplicabilidade de verificação de idade e de mecanismos parentais antes de coletar qualquer dado. Nenhum dado real deve entrar no ambiente experimental.

[LGPD, Lei nº 13.709/2018](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) · [Enunciado ANPD nº 1/2023](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-enunciado-sobre-o-tratamento-de-dados-pessoais-de-criancas-e-adolescentes) · [ECA Digital, Lei nº 15.211/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
