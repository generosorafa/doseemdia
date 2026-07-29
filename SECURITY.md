# Segurança e futura sincronização

## Estado atual

O GitHub Pages continua no modo local enquanto as variáveis Firebase estiverem
vazias. O código possui uma camada de login Google e Firestore pronta para
validação em um projeto de desenvolvimento. Ela não deve ser ativada no site
público antes da publicação e dos testes das regras.

Dados de medicamentos nunca devem aparecer em URLs, analytics, logs, relatórios
de erro ou mensagens de suporte sem autorização explícita.

## Google e Firebase

Login com Google identifica o usuário; ele não isola os documentos sozinho.
Quando a nuvem for ativada, todas as leituras e gravações deverão ser validadas
por regras do Firestore usando o `uid` autenticado.

Estrutura implementada:

```text
users/{uid}/medications/{medicationId}
users/{uid}/medications/{medicationId}/doses/{doseId}
```

O arquivo `firestore.rules` exige o `uid`, fecha o esquema de campos, preserva
campos imutáveis e nega todo caminho não previsto. Os testes do emulador usam
duas contas, acesso anônimo, campos inválidos e consultas globais.

Antes da ativação:

- Projetos separados para desenvolvimento e produção.
- Regras testadas no emulador com tentativas de acesso cruzado (`npm run
  test:rules`).
- Negar tudo por padrão.
- App Check monitorado e posteriormente aplicado.
- Limites de tamanho, tipo e campos permitidos em cada documento.
- Exportação e exclusão dos dados clínicos implementadas; exclusão da identidade
  Auth e política de retenção precisam ser fechadas antes de produção.
- Backups criptografados e restauração testada.
- Sem credenciais administrativas no navegador.
- Contas administrativas com MFA e privilégio mínimo.
- Calendar OAuth separado do login, usando o menor escopo possível.
- Tokens de calendário protegidos e revogáveis.
- Avaliação jurídica/LGPD antes de receber dados de saúde na nuvem.

A configuração pública do SDK Firebase identifica o projeto, mas não substitui
autorização. A proteção depende principalmente das Security Rules, do Auth e do
App Check. O Firestore usa cache somente em memória; a sessão Google continua
persistida pelo Firebase Authentication.

- https://firebase.google.com/docs/firestore/security/rules-conditions
- https://firebase.google.com/docs/app-check/web/recaptcha-provider
- https://firebase.google.com/docs/projects/api-keys

O procedimento completo, incluindo ordem de publicação, App Check, teste em
dois aparelhos e resposta a incidentes, está em
[`docs/FIREBASE_SETUP.md`](./docs/FIREBASE_SETUP.md).

## Bloqueadores de produção

- P0: qualquer possibilidade de um usuário ler ou alterar dados de outro.
- P0: conteúdo de saúde em logs ou analytics.
- P0: segredo ou credencial administrativa no cliente ou repositório.
- P0: cálculo divergente da programação confirmada.
- P1: ausência de exclusão, exportação ou plano de incidente.
- P1: dependência de produção com vulnerabilidade crítica ou alta conhecida.

Relatos de segurança não devem conter dados reais de medicamentos. O canal
formal de comunicação será definido antes do lançamento público.
