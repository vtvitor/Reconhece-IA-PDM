# Reconhece-IA-PDM

Protótipo escolar de chamada inteligente com React Native, Expo SDK 54, Node.js e SQLite persistente.

## Executar

Use Node.js 22.16+ da série 22. Clone o repositório, execute `npm install`, copie `.env.example` para `.env` e configure a chave de demonstração do professor e o endereço da API conforme o [guia completo](INSTALACAO.md).

Terminal 1: `npm run api`

Terminal 2: `npx expo start --clear`

Teste automatizado: `npm run test:api`.

O servidor cria o banco SQLite ao iniciar. Os arquivos de dados e credenciais não fazem parte do Git. A biometria local não equivale à comparação facial de alunos. Push remoto requer configuração do EAS e teste no aparelho. Use apenas dados fictícios. Este projeto não foi implantado em produção.

[Instruções detalhadas e requisitos PDM](INSTALACAO.md).
