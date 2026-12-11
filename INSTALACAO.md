# RECONHECE AI — atualização do projeto PDM

Projeto PDM baseado em `julio-cpm/Chamada-Reconhecimento-Facial`, commit `51ca21377288d26534fcc03125f5a09bf65fb957`. Este repositório inclui a atualização funcional e os arquivos originais necessários (`assets/` e `index.js`). O aplicativo usa React Native / Expo SDK 54 e a API usa Node.js / SQLite.

## Versão web (sem Expo Go)

Para executar no computador, pare os processos anteriores (Ctrl+C nos terminais), atualize com `git pull origin main` e rode `npm run api` na pasta do projeto. Abra **http://localhost:3001** no navegador. Não é necessário iniciar o Expo nem instalar dependências novas para essa versão; requer Node.js 22.16+ e o arquivo local `.env` já configurado. O mesmo SQLite do servidor é usado, sem recriar ou apagar seus dados.

O navegador oferece cadastro/login, gráficos, frequência, calendário, código de presença, justificativas, câmera/microfone (quando autorizados), arquivos de demonstração persistidos em IndexedDB e exportação por download, localização com link para mapa e notificações enquanto a aba está aberta. A versão web não usa SQLite interno do celular, biometria nem push remoto com a aba fechada; a versão mobile continua separada. Permissões administradas pela escola, modo privado e indisponibilidade de hardware podem limitar os recursos. Use dados fictícios; saia da conta em computador compartilhado. O mapa externo compartilha coordenadas com o provedor somente quando você abre o link. 

## 1. Instalar no computador (Windows)

Pré-requisitos: Git, Node.js **22.16 ou posterior da série 22** (o servidor usa `node:sqlite`) e acesso a um aparelho Android/iOS compatível com Expo SDK 54. Use um computador próprio/da escola autorizado para o projeto.

1. Clone o repositório, caso ainda não esteja no computador:

```bash
git clone https://github.com/vtvitor/Reconhece-IA-PDM.git
cd Reconhece-IA-PDM
```

2. Abra o terminal na raiz do projeto e execute:

```bash
npm install
```

Isso instala as dependências e gera `package-lock.json`. O repositório não inclui `node_modules`. Se `npx expo install --check` indicar incompatibilidade, execute `npx expo install --fix`.

3. No terminal do Windows, crie o arquivo local de configurações:

```cmd
copy .env.example .env
```

No PowerShell também funciona `Copy-Item .env.example .env`. No macOS/Linux use `cp .env.example .env`.

Abra `.env` no editor. Troque `TEACHER_KEY` por uma chave longa de demonstração, conhecida apenas pelo responsável pelo teste. Não adicione dados pessoais reais. Configure `EXPO_PUBLIC_API_URL=http://IP_DO_COMPUTADOR:3001` se a detecção automática do host Metro não funcionar. Para achar o IPv4 local no Windows, execute `ipconfig`. Exemplo fictício: `EXPO_PUBLIC_API_URL=http://192.168.1.100:3001`. Celular e computador precisam estar na mesma rede de teste confiável. Não exponha esse servidor HTTP de demonstração à internet. Para distribuição real, será necessário HTTPS.

## 2. Rodar

Terminal 1, na pasta do projeto:

```bash
npm run api
```

O servidor cria `server/data/chamada.sqlite` automaticamente. Verifique a API pelo navegador do computador: `http://localhost:3001/health`. Deve retornar `{"ok":true,"database":"sqlite"}`.

Terminal 2, na mesma pasta:

```bash
npx expo start --clear
```

Abra o QR code com uma versão compatível do Expo Go ou use uma development build do SDK 54. O pacote é voltado a Android/iOS, não à versão web. Para emulador Android, a URL padrão alternativa é `http://10.0.2.2:3001`. Se o celular não conectar, confira IP, Wi-Fi, permissão de rede/firewall e se o terminal da API está ativo. Não desative o firewall inteiro. Builds Android próprios precisam de HTTPS, ou de configuração explícita de HTTP apenas no ambiente de desenvolvimento.

## 3. Demonstrar na aula

1. Cadastre um aluno fictício (por exemplo `aluno@example.test`, senha própria com pelo menos 8 caracteres).
2. Saia da conta, crie um professor fictício com o código `TEACHER_KEY` escolhido e entre.
3. Em Frequência, informe o e-mail do aluno, a disciplina e a data (AAAA-MM-DD). Abra uma chamada. O professor recebe um código válido por 15 minutos.
4. Entre como o aluno, abra Registrar presença, selecione a chamada, informe o código do professor e confirme a biometria do próprio aparelho. Se não houver biometria disponível, o professor pode marcar a presença manualmente na tela Frequência.
5. Confira a presença no calendário, na frequência e no gráfico da página inicial. O professor pode editar ou excluir a chamada e marcar faltas. Chamadas pendentes não são contadas no percentual; o professor deve concluir como presente ou falta.
6. Para testar justificativa, o professor marca falta; o aluno salva uma justificativa fictícia, edita ou exclui enquanto aguarda revisão. O professor pode aceitar ou recusar. A aceitação registra a decisão, sem alterar automaticamente o total de faltas (não foi definida regra escolar de abono).
7. Feche e reabra o aplicativo: sessão, cache SQLite e arquivos locais continuam disponíveis. Reinicie o servidor sem apagar a pasta `server/data`: usuários e registros continuam no banco. Quando a API estiver indisponível, os últimos registros sincronizados aparecem em modo somente leitura; alterações exigem conexão.
8. Em Multimídia, tire uma foto de um objeto, grave e reproduza um áudio de teste ou importe um documento fictício. Exportar arquivo no Android permite escolher uma pasta externa (Storage Access Framework); no iOS abre a folha de compartilhamento. Os arquivos permanecem no dispositivo e não são enviados como justificativas.
9. Em Mapa, permita localização para mostrar a posição atual; a coordenada não é enviada ao backend. O mapa externo também está disponível; a renderização do mapa nativo em builds próprios pode exigir configuração de chave do provedor.
10. Em Notificações, teste a notificação local. Para push remoto real, siga a seção abaixo.

## 4. Requisitos da foto

| Requisito | Implementação |
| --- | --- |
| Áudio | `expo-audio`, gravação e reprodução, cópia para documentos internos |
| Câmera | `expo-camera`, captura voluntária e persistência de foto |
| Mapa e localização | `expo-location`, `react-native-maps` e link de mapa externo |
| Push notification | Token Expo cadastrado na API; envio de notificações quando a chamada/justificativa muda. Requer projeto EAS e credenciais. Notificação local disponível separadamente. |
| Armazenamento interno | Arquivos no diretório de documentos; sessão no SecureStore |
| Armazenamento externo | Exportação para pasta escolhida no Android (SAF) / compartilhamento no iOS |
| Banco interno | SQLite (`expo-sqlite`) para cache do histórico e índice de mídias |
| GET, POST, PUT, DELETE | Requisições REST reais entre Expo e servidor Node |
| JSON | Envio e recebimento via `fetch`, `Content-Type: application/json` |
| Banco do servidor | SQLite persistente em disco: usuários, sessões, chamadas, justificativas e tokens de push |

## 5. Push remoto (não é o mesmo que notificação local)

Para usar push no Android SDK 54, não basta Expo Go. É preciso criar um projeto EAS, configurar credenciais FCM/APNs e instalar uma development build ou uma build própria. Consulte https://docs.expo.dev/push-notifications/push-notifications-setup/ . Use `npx expo install expo-dev-client`, configure o projeto EAS (por exemplo, `npx eas-cli init`) e a build (`npx eas-cli build:configure`). Configure as credenciais pelo fluxo oficial da sua conta autorizada e informe `EXPO_PUBLIC_EAS_PROJECT_ID` no `.env` se o ID não estiver em `app.json`. Na tela Notificações, toque em Ativar push remoto. O backend usa o Expo Push API para enviar os avisos, mas a entrega remota não foi testada porque não há acesso a essas credenciais ou a um aparelho.

## 6. Endpoints e modelo do banco

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | `/health` | Status da API |
| POST | `/api/register`, `/api/login` | Cadastro/login |
| GET | `/api/me` | Perfil da sessão |
| POST | `/api/logout` | Revogar sessão |
| GET | `/api/attendance` | Registros próprios; professor vê os registros que criou |
| POST | `/api/attendance` | Professor cria registro |
| PUT / DELETE | `/api/attendance/:id` | Professor edita/exclui registro próprio |
| POST | `/api/attendance/:id/checkin` | Aluno dono do registro e código válido |
| POST / PUT / DELETE | `/api/attendance/:id/justification` | Aluno dono da falta; edição/exclusão antes da avaliação |
| PATCH | `/api/attendance/:id/justification` | Professor responsável avalia |
| POST / DELETE | `/api/push-token` | Registrar/remover token de push |

`users` 1:N `attendance` (student_id e teacher_id); `attendance` 1:0..1 `justifications`; `users` 1:N `sessions` e `push_tokens`. Senhas são salgadas e derivadas com scrypt; tokens de sessão são aleatórios e só seus hashes ficam no banco do servidor. SQL parametrizado e validação de proprietário/perfil nas rotas. O banco é criado por `CREATE TABLE IF NOT EXISTS` e não é um arquivo fictício. O banco local do aplicativo possui tabelas `cache` e `media` por usuário.

### Testes executados

```bash
npm run test:api
```

O teste automatizado usa um SQLite temporário e verifica autenticação, permissões, criação/leitura/edição/exclusão, código de presença, justificativas, rejeição de acessos indevidos e recuperação de registros e sessão após reiniciar o processo. Não necessita instalar dependências para executar (Node 22.16+). A sintaxe dos arquivos JavaScript/JSX foi verificada, mas o pacote mobile não foi compilado/instalado em um aparelho neste ambiente: não havia acesso à rede do npm nem ao Android/iOS.

### Publicação no GitHub

O código está neste repositório. Depois dos testes no aparelho, confira os arquivos com `git status`. Não publique `.env`, banco SQLite, arquivos de alunos nem credenciais. Ao modificar o projeto, faça commits em uma branch para revisão do grupo.

## 7. Limitações e segurança

- A biometria usa `expo-local-authentication`: Face ID ou digital conforme o aparelho. Não há reconhecimento facial 1:N, comparação de rostos de estudantes, modelo DeepFace/YOLO, prova de vida nem validação biométrica do servidor. O código temporário é verificado pelo backend; a autenticação local não impede fraude em cliente modificado ou conta compartilhada. O professor deve conferir as chamadas. Não é um sistema de identificação escolar pronto para produção.
- O banco do servidor fica no disco do computador, não foi implantado na nuvem. Para um servidor público, use HTTPS, armazenamento persistente com backup, controle de cadastro/identidade, turmas autorizadas, política de privacidade e revisão de segurança. Render sem disco persistente não é adequado para esse arquivo SQLite. Não foram provisionados serviços pagos.
- A biometria do sistema operacional não envia imagens ou templates ao banco. Localização é consultada voluntariamente e não persistida. Fotos/áudios/documentos ficam no dispositivo e somente são exportados por ação do usuário. Não use fotos de estudantes, atestados reais ou dados pessoais sensíveis neste protótipo. Não grave pessoas sem autorização. O cache e arquivos locais não são criptografados pela aplicação, embora fiquem no sandbox do app.
- A implementação recria as telas ligadas aos dados, mantendo a navegação, as cores azul e vermelho e os gráficos do projeto. O layout original não foi preservado pixel a pixel.
