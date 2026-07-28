# Segurança e futura sincronização

## Estado atual

O MVP salva a rotina apenas no navegador. A fundação de login Google pode ser
ativada em um projeto Firebase de testes, mas a sincronização de medicamentos
continua bloqueada. Não existe painel administrativo ou banco remoto conectado
à interface. Isso reduz o impacto de um incidente remoto, mas não protege
contra alguém que obtenha acesso ao aparelho ou ao perfil do navegador.

Dados de medicamentos nunca devem aparecer em URLs, analytics, logs, relatórios
de erro ou mensagens de suporte sem autorização explícita.

## Google e Firebase

Login com Google identifica o usuário; ele não isola os documentos sozinho.
Quando a nuvem for ativada, todas as leituras e gravações deverão ser validadas
por regras do Firestore usando o `uid` autenticado.

Estrutura proposta:

```text
users/{uid}
  medications/{medicationId}
    doses/{doseId}
```

As regras versionadas em `firestore.rules` negam tudo por padrão, conferem o
`uid` no caminho, limitam campos e tipos e impedem alterações em datas
imutáveis. A regra abaixo ilustra apenas o princípio de isolamento:

```text
match /users/{userId}/{document=**} {
  allow read, write:
    if request.auth != null && request.auth.uid == userId;
}
```

Antes da ativação:

- Projetos separados para desenvolvimento e produção.
- Regras testadas no emulador com tentativas de acesso cruzado. Execute
  `npm run test:rules` antes de cada publicação das regras.
- Negar tudo por padrão.
- App Check com reCAPTCHA Enterprise monitorado e posteriormente aplicado.
- Limites de tamanho, tipo e campos permitidos em cada documento.
- Exportação, exclusão de conta e política de retenção implementadas.
- Backups criptografados e restauração testada.
- Sem credenciais administrativas no navegador.
- Contas administrativas com MFA e privilégio mínimo.
- Calendar OAuth separado do login, usando o menor escopo possível.
- Tokens de calendário protegidos e revogáveis.
- Avaliação jurídica/LGPD antes de receber dados de saúde na nuvem.

A configuração pública do SDK Firebase identifica o projeto, mas não substitui
autorização. A proteção depende principalmente das Security Rules e do App
Check, conforme a documentação oficial:

- https://firebase.google.com/docs/firestore/security/rules-conditions
- https://firebase.google.com/docs/app-check/web/recaptcha-provider
- https://firebase.google.com/docs/projects/api-keys

## Bloqueadores de produção

- P0: qualquer possibilidade de um usuário ler ou alterar dados de outro.
- P0: conteúdo de saúde em logs ou analytics.
- P0: segredo ou credencial administrativa no cliente ou repositório.
- P0: cálculo divergente da programação confirmada.
- P1: ausência de exclusão, exportação ou plano de incidente.
- P1: dependência de produção com vulnerabilidade crítica ou alta conhecida.

Relatos de segurança não devem conter dados reais de medicamentos. O canal
formal de comunicação será definido antes do lançamento público.
