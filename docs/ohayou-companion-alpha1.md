# Ohayōu Neural — mascotes flutuantes (Alpha 1)
Protótipo **100% local** com 3 personagens vetoriais baseados no esboço: estrela, triângulo e círculo. Não consulta a rede neural, API ou banco de dados. As 25 mensagens estão em `src/neural-companions.tsx`, na constante `DEMO_MESSAGES`.

- Mensagens de navegação ao mudar de aba.
- Dicas ao selecionar texto (mínimo 8 caracteres).
- Clique no mascote para dicas gerais.
- Seletor de personagem, memorizado em localStorage quando disponível.
- Botão para ocultar/mostrar.
- Frase da coordenadora Júlia é **somente uma simulação**, mostrada após 30 s: não verifica avisos reais.
- Acessível por botões, responsivo e com redução de movimentos.
- Sem timers contínuos, scripts remotos ou alterações em APIs.

Para validar: `npm ci && npm run build`. Verifique também no navegador desktop e celular, navegação, seleção e fechamento de modais. Não está integrado à inferência da Ohayōu Neural; é apenas o protótipo visual e de falas fixas.
