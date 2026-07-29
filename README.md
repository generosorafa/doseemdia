# Dose em Dia

MVP para organizar horários informados pelo usuário, registrar doses e exportar
a programação para calendários. O código já possui uma camada opcional de conta
Google + Firestore, mas ela permanece desligada enquanto o ambiente Firebase
não estiver configurado e validado.

## Limites desta versão

- Não prescreve nem interpreta tratamentos.
- Não altera horários para evitar doses durante a madrugada.
- Não orienta o que fazer em caso de dose esquecida.
- No site público atual, os registros continuam no armazenamento do navegador.
- Quando as variáveis Firebase são fornecidas, o login passa a ser obrigatório
  e cada conta acessa somente `users/{uid}`.
- Não possui anúncios nem analytics de saúde.

## Funcionalidades

- Programação por intervalo de horas ou horários determinados.
- Revisão obrigatória dos horários antes de salvar.
- Aviso quando a programação inclui a madrugada.
- Registros de tomado, pulado e desfazer.
- Histórico local.
- Exportação `.ics` com título privado opcional.
- Backup JSON, exclusão local e PWA básica.
- Cabeçalhos de segurança no servidor.
- Login Google opcional, sincronização privada e migração local confirmada.
- Regras Firestore com esquema fechado e testes de isolamento Alice/Bob.

## Desenvolvimento

Requer Node.js `>=22.13.0`.

```bash
npm install
npm run dev
npm run lint
npm test
npm run test:pages
npm run test:rules
npm run verify:firebase
```

## GitHub Pages

A versão estática é publicada automaticamente a partir da branch `main` em:

https://generosorafa.github.io/doseemdia/

Enquanto as Repository Variables `VITE_FIREBASE_*` estiverem vazias, ela
continua local-first: os medicamentos ficam apenas no navegador usado para o
teste.

O nome “Dose em Dia” é provisório e precisa de pesquisa de marca e domínio antes
de um lançamento comercial.

Leia [SECURITY.md](./SECURITY.md) e siga o
[passo a passo do Firebase](./docs/FIREBASE_SETUP.md) antes de habilitar
autenticação ou nuvem.
