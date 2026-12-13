# StudyFlow — Foundation Alpha 1

Fase 0 da Ohayōu Enterprise. Ambiente experimental independente do Ohayōu IA, limitado a dez contas fictícias. A API v1, o gerenciamento de perfil e o acesso com passkeys são funcionais. A seção Módulos apresenta o roadmap com o estado Planejado.

## Rodar localmente

Requisitos: Node.js 24 LTS recomendado (mínimo 22), npm, navegador com passkeys e acesso à instalação das dependências. Use um navegador recente com um autenticador do sistema, chave física ou o autenticador virtual dos testes.

```bash
npm ci
npm run db:init
npm run invite:local -- student
npm run dev
```

Abra [http://localhost:8787](http://localhost:8787/) usando exatamente esse endereço. Na opção **Tenho convite**, informe um nome fictício e cole o código emitido. O convite expira em 24 horas. Para criar a primeira conta administrativa local, execute `npm run invite:local -- admin`. Convites emitidos pela interface sempre criam contas Estudante. A função de convite de desenvolvimento usa somente D1 local. O armazenamento local do Wrangler fica em `.wrangler/`. A aplicação usa o preview local de produção do Vite pelo Wrangler. Depois de editar a interface, repita `npm run build:web`.

## Validar

```bash
npx playwright install --with-deps chromium
npm run check
npm run bench:local
STUDYFLOW_D1_DATABASE_ID=00000000-0000-4000-8000-000000000002 npm run deploy:production -- --dry-run
```

O teste E2E inicia um Worker e cria um D1 descartável com convites aleatórios. Se já houver um binário Chromium no ambiente, defina `STUDYFLOW_CHROMIUM` com o caminho. Use `npm run build:core` para compilar o Core de forma independente. GitHub Actions executa esta validação em pushes e pull requests quando o projeto estiver em um repositório GitHub.

## Guias e evidências

| Documento | Conteúdo |
| --- | --- |
| [Arquitetura](docs/specs/architecture.md) | Estrutura, entidades, API e roadmap |
| [ADR 001](docs/adr/0001-foundation.md) | Decisões de segurança, consistência e limites |
| [Homologação e cotas](docs/runbooks/staging.md) | Preparação autorizada, uso gratuito e restrição de cotas |
| [Recuperação e privacidade](docs/runbooks/privacy-recovery.md) | LGPD, ECA Digital, conta, retenção e backups |
| [Segurança](docs/specs/security.md) | Controles, escopo e riscos residuais |
| [Testes](docs/specs/testing.md) | Resultado, ambiente e cobertura |
| [Desempenho](docs/specs/performance.md) | Medições locais e roteiro de benchmark Cloudflare |
| [Aceitação e limitações](docs/specs/acceptance.md) | Matriz e encaminhamento para VR — QA |

O deploy usa o Worker studyflow em produção. Consulte o [runbook de produção](docs/runbooks/production.md) para configurar o banco e o secret. O piloto com estudantes reais e a Fase 1 continuam sujeitos às liberações da matriz.
