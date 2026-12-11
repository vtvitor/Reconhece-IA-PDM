## Versão web (sem Expo Go)

Para executar no computador, pare os processos anteriores (Ctrl+C nos terminais), atualize com `git pull origin main` e rode `npm run api` na pasta do projeto. Abra **http://localhost:3001** no navegador. Não é necessário iniciar o Expo nem instalar dependências novas para essa versão; requer Node.js 22.16+ e o arquivo local `.env` já configurado. O mesmo SQLite do servidor é usado, sem recriar ou apagar seus dados.

O navegador oferece cadastro/login, gráficos, frequência, calendário, código de presença, justificativas, câmera/microfone (quando autorizados), arquivos de demonstração persistidos em IndexedDB e exportação por download, localização com link para mapa e notificações enquanto a aba está aberta. A versão web não usa SQLite interno do celular, biometria nem push remoto com a aba fechada; a versão mobile continua separada. Permissões administradas pela escola, modo privado e indisponibilidade de hardware podem limitar os recursos. Use dados fictícios; saia da conta em computador compartilhado. O mapa externo compartilha coordenadas com o provedor somente quando você abre o link. 

# Reconhece-IA-PDM

Protótipo escolar de chamada inteligente com React Native, Expo SDK 54, Node.js e SQLite persistente.

## Executar

Use Node.js 22.16+ da série 22. Clone o repositório, execute `npm install`, copie `.env.example` para `.env` e configure a chave de demonstração do professor e o endereço da API conforme o [guia completo](INSTALACAO.md).

Terminal 1: `npm run api`

Terminal 2: `npx expo start --clear`

Teste automatizado: `npm run test:api`.

O servidor cria o banco SQLite ao iniciar. Os arquivos de dados e credenciais não fazem parte do Git. A biometria local não equivale à comparação facial de alunos. Push remoto requer configuração do EAS e teste no aparelho. Use apenas dados fictícios. Este projeto não foi implantado em produção.

[Instruções detalhadas e requisitos PDM](INSTALACAO.md).
