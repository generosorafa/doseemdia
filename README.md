# Dose em Dia

MVP local-first para organizar horários informados pelo usuário, registrar doses
e exportar a programação para calendários.

## Limites desta versão

- Não prescreve nem interpreta tratamentos.
- Não altera horários para evitar doses durante a madrugada.
- Não orienta o que fazer em caso de dose esquecida.
- Não possui conta, login, banco de dados remoto, anúncios ou analytics de saúde.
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

Requer Node.js `>=22.13.0`.

```bash
npm install
npm run dev
npm run lint
npm test
npm run test:pages
```

## GitHub Pages

A versão estática é publicada automaticamente a partir da branch `main` em:

https://generosorafa.github.io/doseemdia/

Ela continua local-first: os medicamentos ficam apenas no navegador usado para
o teste.

O nome “Dose em Dia” é provisório e precisa de pesquisa de marca e domínio antes
de um lançamento comercial.

Leia [SECURITY.md](./SECURITY.md) antes de habilitar autenticação ou nuvem.
