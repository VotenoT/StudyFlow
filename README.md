# StudyFlow
Demonstração funcional da central de estudos, em português, inspirada nas referências EstudaMais.

- Início, atividades, IA Aulas, agenda, checklist, horários, automação, álbum e admin demonstrativo.
- React + Vite + TypeScript estrito; hospedagem estática e PWA. `npm ci`, `npm run dev`, `npm run build`, `npm run preview`.
- O modo demo grava dados no próprio navegador. Não tem autenticação, sincronização, IA externa, CMSP real, compartilhamento, push ou execução em segundo plano. O Admin edita somente perfis fictícios nesta instalação. Não inserir dados pessoais reais.
- Resumos são produzidos a partir de roteiros fictícios. Automações executam no navegador nas ações descritas na interface; não use como alarmes. As imagens de exemplo são ilustrações locais e fotos importadas não são enviadas.
- Cloudflare Workers Static Assets: mantenha `npm run deploy:production` no Workers Builds (build separado opcional). Valide sem publicar com `npm run deploy:production -- --dry-run`. O comando da demo compila a interface e publica somente o Worker estático `studyflow`; não aplica migrações nem apaga bancos ou buckets. Use um Worker separado para experimentos.
- O código anterior permanece no histórico Git; esta branch não altera deploys existentes.


## Teste de navegador

Depois de `npm run build`: `pip install playwright==1.62.0 pillow==13.0.0`, `python -m playwright install chromium` e `python tests/browser-smoke.py`. O teste inicia um servidor HTTP local descartável.
