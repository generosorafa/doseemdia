# Dose em Dia

MVP local-first para organizar horários informados pelo usuário, registrar doses
e exportar a programação para calendários.

## Limites desta versão

- Não prescreve nem interpreta tratamentos.
- Não altera horários para evitar doses durante a madrugada.
- Não orienta o que fazer em caso de dose esquecida.
- O login Google fica disponível somente quando um projeto Firebase de testes é
  configurado.
- Mesmo após o login, medicamentos e registros continuam apenas no navegador:
  a sincronização remota ainda está bloqueada.
- Não possui anúncios ou analytics de saúde.
- Os registros ficam no armazenamento do navegador e podem ser apagados ao
  limpar os dados do site.

## Funcionalidades

- Programação por intervalo de horas ou horários determinados.
- Revisão obrigatória dos horários antes de salvar.
- Aviso quando a programação inclui a madrugada.
- Registros de tomado, pulado e desfazer.
- Histórico local.
- Exportação `.ics` com título privado opcional.
- Backup JSON, exclusão local e PWA básica.
- Cabeçalhos de segurança no servidor.

## Desenvolvimento

Requer Node.js `>=22.13.0`. Os testes das regras do Firestore requerem Java 21
ou superior.

```bash
npm install
npm run dev
npm run lint
npm test
npm run test:rules
```

## Firebase de testes

1. Crie um projeto separado para homologação.
2. Copie `.env.example` para `.env.local` e preencha apenas a configuração
   pública do aplicativo web.
3. Copie `.firebaserc.example` para `.firebaserc` e informe o ID do projeto.
4. Ative o provedor Google no Firebase Authentication.
5. Crie o Firestore na região escolhida e publique `firestore.rules`.
6. Registre o aplicativo no App Check com reCAPTCHA Enterprise, monitore as
   métricas e só depois ative a exigência de tokens válidos.

Não adicione contas de serviço, segredos OAuth ou tokens ao navegador ou ao
repositório.

O nome “Dose em Dia” é provisório e precisa de pesquisa de marca e domínio antes
de um lançamento comercial.

Leia [SECURITY.md](./SECURITY.md) antes de habilitar autenticação ou nuvem.
