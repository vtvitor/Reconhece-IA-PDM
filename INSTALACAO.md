# Reconhece AI — portal do aluno (protótipo facial sintético)

## Executar
Na pasta do projeto, pare a API antiga (Ctrl+C), execute `git pull origin main`, `npm install`, `npm run api` e abra http://localhost:3001. Node.js 22.16+.

## Fluxo
1. Entre com uma conta fictícia de aluno e inicie aulas de demonstração na página inicial.
2. Em Cadastrar rosto (demo), selecione um robô fictício. A API salva seu identificador no SQLite, associado à conta. É possível trocar ou remover o cadastro.
3. Registrar presença > Comparar rosto fictício. Escolha a amostra alternativa do mesmo robô; a API compara os valores geométricos sintéticos e registra a presença somente se corresponder. Um robô diferente é recusado. Não é identificação de pessoas.
4. Opcional: Abrir câmera (demonstração). O MediaPipe detecta apenas se há um rosto na webcam, localmente. Nenhuma imagem ou característica biométrica real é armazenada, comparada ou transmitida. A câmera não autentica nem registra presença sozinha.
5. Frequência, calendário e justificativas refletem o registro SQLite. Reiniciar não apaga o cadastro nem as chamadas. Os registros anteriores permanecem.
 
O servidor aceita somente identificadores das seis amostras predefinidas; não aceita fotografias ou vetores de pessoas reais. Todos os registros são aulas de demonstração. Não use em chamadas reais. Não burle restrições da escola. A webcam precisa de permissão e, no primeiro uso, o servidor baixa o modelo público BlazeFace. Se o download falhar, a comparação fictícia continua disponível sem webcam, QR ou Windows Hello.

Testes de API: `npm run test:api`. Teste unitário das amostras: `node --test server/synthetic-faces.test.mjs`. O funcionamento da câmera deve ser testado no navegador autorizado.
