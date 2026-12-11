# Reconhece AI — portal do aluno / comparação facial individual local

## Executar
Pare a API antiga com Ctrl+C e execute `git pull origin main`, `npm install`, `npm run api`. Abra http://localhost:3001 no mesmo computador. Node.js 22.16+.

## Teste pessoal voluntário
1. Em computador pessoal autorizado, cadastre uma conta fictícia e inicie aulas de demonstração.
2. Meu rosto > Cadastrar meu rosto. Leia o aviso, escolha uma frase secreta local com 12+ caracteres, autorize a webcam e capture seu rosto.
3. Registrar presença > Comparar meu rosto. Use a mesma frase secreta, abra a câmera e capture outro quadro. O navegador compara duas referências da mesma pessoa; não pesquisa outras pessoas nem identifica terceiros.
4. A referência numérica é criptografada localmente com AES-GCM e chave derivada da frase secreta por PBKDF2. Nenhuma foto, vetor, frase secreta ou pontuação é enviada ao servidor. Use somente seu rosto, sem dados reais de alunos, sem computador compartilhado. Apague o cadastro local na aba Meu rosto. Se esquecer a frase ou apagar os dados do navegador, recadastre.
5. O SQLite salva somente a presença de demonstração associada à conta e aula; não é uma autenticação biométrica auditada pelo servidor. O resultado pode ser enganado por fotos e o limiar é ilustrativo, não validado clinicamente ou para uso escolar real. A comparação não prova identidade, vida ou presença física. A opção sintética permanece como alternativa.
 
A biblioteca @vladmandic/face-api carrega os modelos do pacote npm local; não é uma API externa de fotos. Não instale em computadores bloqueados nem contorne políticas da escola. Para alunos reais, seria necessária revisão de privacidade, segurança, consentimento e autorização da escola. As chamadas são fictícias.
 
Testes: `npm run test:api`. O teste com webcam depende do hardware e deve ser feito em navegador autorizado. A versão mobile legada não implementa este fluxo.

## Diagnóstico facial
Execute `npm run check:face` após `npm install` para verificar a biblioteca e os três modelos locais. Abra a webcam em Meu rosto, aguarde o status Pronto e só então capture. Em caso de falha, a interface informa se foi permissão, webcam, biblioteca ou carregamento de modelo.

## Notificações push web
Após `npm install`, abra Avisos > Ativar notificações, permita no navegador e use Enviar notificação de teste. O servidor gera e guarda as chaves VAPID no SQLite e verifica pendências uma vez por minuto (no máximo um lembrete por dia por inscrição). A notificação tem texto genérico; não envia informações faciais nem localização. Para receber com a página fechada, o servidor deve permanecer ligado, com conexão aos serviços push do navegador. O navegador precisa suportar Service Worker e Push API, em localhost ou HTTPS; em dispositivos Apple móveis pode ser necessário instalar o site na tela inicial (não configurado aqui). Desative em Avisos ou saia da conta. A inscrição fica vinculada à sessão e é removida quando ela expira. Não contorne bloqueios institucionais.
