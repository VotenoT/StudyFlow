# Luka local — laboratório StudyFlow

A aba IA Aulas oferece um formulário experimental quando `VITE_LUKA_LOCAL_LAB=true` estiver definido no build. Ao enviar uma dúvida, o navegador chama somente `http://127.0.0.1:8765/v1/chat/completions`. O servidor local deve ser iniciado pelo desenvolvedor com os seus próprios pesos privados verificados. Sem o servidor, a tela exibe a falha. Nenhuma credencial, histórico ou dados globais do StudyFlow são enviados, e a pergunta fica apenas no estado do componente.

1. No StudyFlow-Neural, use a branch `native-educational-validation-v1`. Instale PyTorch CPU e crie um manifesto JSON privado com `weights`, `tokenizer`, `weights_sha256` e `tokenizer_sha256` contendo caminhos locais e hashes conferidos.
2. Execute `python -m neural_alpha.luka_studyflow_api manifesto.json --origin http://127.0.0.1:4173`.
3. Neste repositório, execute `npm ci`, `VITE_LUKA_LOCAL_LAB=true npm run build` e `npm run preview -- --host 127.0.0.1 --port 4173`. Abra `http://127.0.0.1:4173/#aulas`.
4. Envie uma pergunta curta; o contexto neural é de 128 tokens, com 24 reservados para resposta. A API rejeita entradas grandes. Valide conteúdo com o material didático. O candidato experimental ainda apresenta regressões.

O recurso é desativado por padrão. A publicação e a homologação pedagógica ficam condicionadas à avaliação da capacidade do modelo.
