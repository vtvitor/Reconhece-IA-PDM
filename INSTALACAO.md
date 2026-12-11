# Reconhece AI — portal do aluno (web)

## Executar
Na pasta do repositório: `git pull origin main`, `npm install`, `npm run api`. Abra **http://localhost:3001** no navegador do próprio PC. Node 22.16+ obrigatório. Não execute o Expo para a versão web.

## Fluxo
1. Cadastre uma conta fictícia de aluno. Na página inicial, inicie aulas de demonstração: três aulas do dia e uma falta anterior. Não são chamadas reais da escola.
2. Em Meu dispositivo, confirme a senha e cadastre uma passkey WebAuthn. O autenticador do sistema pode usar rosto (Windows Hello/Face ID), digital ou PIN. Não há captura, armazenamento ou comparação facial de estudantes. A API usa SimpleWebAuthn 13.3.3 para verificar assinatura, origem, desafio de uso único, credencial e usuário.
3. Abra Registrar presença e escolha a aula. A confirmação só é persistida após verificação criptográfica. Se o computador compartilhado da escola não permitir passkey, use um dispositivo autorizado; não burle bloqueios.
4. Frequência e calendário exibem os registros persistentes. Justifique uma falta, edite ou exclua a justificativa. A revisão não existe nesta versão aluno-only; justificativas ficam enviadas. Avisos acadêmicos mostram pendências.
5. Reinicie o servidor. O mesmo arquivo server/data/chamada.sqlite mantém usuários, chaves públicas, aulas e justificativas. Registros antigos de professor são mantidos no banco mas não exibidos no portal novo.

O portal é uma demonstração local. Não confirma a identidade física de um estudante, apenas a verificação do autenticador. Não use dados reais nem cadastre passkeys pessoais em PC compartilhado. A versão web é independente do Expo; o código mobile legado é mantido, sem as telas genéricas no menu. Para implantação, configure WEBAUTHN_RP_ID e WEBAUTHN_ORIGIN para o domínio e HTTPS autorizados. A API de professor antiga permanece apenas por compatibilidade com dados/testes anteriores; não é oferecida na interface de aluno. Nenhuma API externa recebe fotos ou biometria. Não há mapa, geolocalização ou tela genérica de multimídia no portal. Os requisitos antigos de mapa, áudio e push remoto não são atendidos nesta versão simplificada.

Testes: `npm run test:api`. A verificação WebAuthn com hardware requer teste no dispositivo.
