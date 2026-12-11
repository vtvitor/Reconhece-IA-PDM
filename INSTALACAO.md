# Reconhece AI — portal do aluno com câmera (demonstração)

## Executar
Na pasta do projeto: `git pull origin main`, `npm install`, `npm run api`. Abra http://localhost:3001 no próprio computador. Node.js 22.16+ obrigatório. Não precisa do Expo, QR Code nem Windows Hello.

## Fluxo
1. Entre com conta fictícia de aluno e inicie aulas de demonstração na página inicial.
2. Registrar presença > Abrir câmera. Autorize a webcam normal em dispositivo autorizado.
3. A biblioteca MediaPipe Face Detector processa os quadros localmente no navegador e detecta se há um rosto. Quando o indicador estiver verde, clique em Salvar presença de demonstração.
4. Frequência, calendário, justificativas e avisos usam o banco SQLite persistente. A presença por câmera aparece como demonstração sem identidade verificada.

O sistema não reconhece quem é a pessoa, não compara rostos, não prova identidade ou presença física e não guarda nem envia imagens. A API de demonstração recebe apenas confirmação voluntária do aluno autenticado. Não use para chamada real nem com imagens de terceiros ou dados reais. A API antiga de passkey permanece por compatibilidade, mas não é usada no fluxo da câmera. O registro por câmera não é equivalente a autenticação WebAuthn.

Na primeira abertura da câmera, o servidor precisa baixar o modelo público BlazeFace do Google. A biblioteca é instalada pelo npm e servida localmente. Se a rede ou a escola impedir a câmera ou o download do modelo, consulte o responsável de TI; não contorne bloqueios. A câmera para ao navegar, sair ou fechar a página. Testes de API: `npm run test:api`. O navegador e a webcam precisam ser testados em dispositivo autorizado.
