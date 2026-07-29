# Firebase seguro — passo a passo do Dose em Dia

Este documento descreve a ativação da conta Google, do Firestore e do Firebase
Hosting. A ordem é deliberada: **as regras são publicadas e testadas antes de o
site receber as variáveis que ativam a nuvem**.

> Estado do código: se as variáveis `VITE_FIREBASE_*` não existirem, o site
> continua no modo local atual. Se todas as variáveis obrigatórias existirem, o
> login passa a ser obrigatório e os dados vêm exclusivamente da conta
> autenticada.

## 1. O que esta arquitetura faz — e o que não faz

### Faz

- Usa o Google somente para autenticar a identidade.
- Salva os tratamentos no Cloud Firestore, separados pelo `uid` do Firebase
  Authentication.
- Exige o mesmo `uid` na regra de toda leitura, gravação e exclusão.
- Mantém o cache clínico do Firestore apenas em memória.
- Exige confirmação para copiar dados antigos do navegador para a nuvem.
- Não sobrescreve um tratamento da nuvem durante a migração.
- Permite exportar e apagar todos os dados clínicos da conta.
- Bloqueia documentos e campos que o aplicativo não conhece.

### Não faz

- Não salva dados no Google Drive nem no Google Agenda.
- Não dá ao Google acesso à rotina cadastrada.
- Não implementa compartilhamento entre pessoas.
- Não concede escopos de Agenda, contatos ou arquivos.
- Não oferece criptografia ponta a ponta. O Firebase protege trânsito e
  armazenamento, mas pessoas com acesso administrativo ao projeto podem
  acessar o Firestore.
- Não substitui uma avaliação jurídica, de privacidade ou de segurança
  profissional antes de produção.

## 2. Decisões que precisam ser confirmadas antes da produção

1. **Dois projetos:** use um projeto Firebase de desenvolvimento agora e outro
   de produção somente depois da validação.
2. **Região do Firestore:** para usuários no Brasil, a opção regional
   `southamerica-east1` (São Paulo) reduz latência e facilita a estratégia de
   residência de dados. A localização do banco não pode ser alterada depois da
   criação. Confirme a decisão jurídica e operacional antes de clicar em
   “Criar”.
3. **Responsável pelo projeto:** a conta proprietária deve ter MFA. Contas de
   colaboradores devem receber somente o papel necessário.
4. **Retenção e suporte:** defina por escrito por quanto tempo dados e backups
   permanecem e como uma solicitação de exclusão será atendida.
5. **Produção:** obtenha revisão de LGPD, política de privacidade, termos,
   resposta a incidentes e fornecedores/suboperadores antes de receber dados
   reais em escala.

Referências oficiais: [locais do Firestore][firestore-locations],
[condições nas regras][rules-conditions] e [chaves de API][api-keys].

## 3. Criar o projeto de desenvolvimento

No [console do Firebase][firebase-console]:

1. Clique em **Adicionar projeto**.
2. Use um nome como `Dose em Dia - Desenvolvimento`.
3. Escolha um `projectId` estável, por exemplo `doseemdia-dev-SEU-SUFIXO`.
   O ID vira parte dos endereços do Firebase e não pode ser renomeado.
4. Desative o Google Analytics nesta fase. O aplicativo não precisa dele e não
   deve enviar conteúdo de saúde para analytics.
5. Conclua a criação.
6. Em **Configurações do projeto > Usuários e permissões**, mantenha o menor
   número possível de proprietários e ative MFA nas contas administrativas.

Não reutilize um projeto de outro aplicativo. Isso aumenta o impacto de uma
configuração errada e mistura permissões, logs e faturamento.

## 4. Registrar o aplicativo Web

1. Em **Visão geral do projeto**, clique no ícone `</>` para adicionar um
   aplicativo Web.
2. Apelido sugerido: `Dose em Dia Web - Desenvolvimento`.
3. Pode marcar Firebase Hosting; o arquivo de configuração já está no
   repositório.
4. Copie os valores exibidos pelo SDK:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

Esses valores identificam o projeto e aparecem no navegador. Eles **não são
segredos administrativos**. A segurança vem das regras, do Auth, do App Check e
das permissões do projeto. Mesmo assim, restrinja a chave de API conforme a
[orientação oficial][api-keys] e nunca coloque uma conta de serviço no site.

## 5. Ativar o login Google

No console:

1. Abra **Authentication > Sign-in method**.
2. Ative **Google**.
3. Selecione um e-mail de suporte controlado pelo responsável do projeto.
4. Salve.
5. Em **Authentication > Settings > Authorized domains**, confira:
   - `localhost` para desenvolvimento;
   - `SEU_PROJECT_ID.firebaseapp.com`;
   - `SEU_PROJECT_ID.web.app`;
   - o domínio definitivo, quando existir.

O login básico solicita somente identidade, nome, e-mail e foto de perfil. A
Agenda será uma integração futura e separada, com consentimento próprio e menor
escopo possível.

### Importante para iPhone e GitHub Pages

Navegadores com proteção contra armazenamento entre sites podem limitar o fluxo
de redirecionamento quando o app está em um domínio e o `authDomain` em outro.
Por isso, o app usa `signInWithPopup` também no celular e mantém o
`authDomain` padrão `SEU_PROJECT_ID.firebaseapp.com`. Isso evita depender do
armazenamento entre sites sem exigir uma nova URI OAuth.

Se o fluxo for alterado futuramente para `signInWithRedirect`, use
`SEU_PROJECT_ID.web.app` como `authDomain` e confira no cliente OAuth da Web:

- origem JavaScript `https://SEU_PROJECT_ID.web.app`;
- URI de redirecionamento
  `https://SEU_PROJECT_ID.web.app/__/auth/handler`.

Consulte as [boas práticas de redirecionamento][redirect-best-practices].

O GitHub Pages pode continuar servindo a versão local enquanto a nuvem é
validada.

## 6. Criar o Firestore sem “modo de teste”

1. Abra **Firestore Database**.
2. Clique em **Criar banco de dados**.
3. Selecione **modo de produção**. Não use o modo de teste.
4. Confirme a região previamente aprovada. Sugestão técnica para o público
   brasileiro: `southamerica-east1`.
5. Não crie documentos manualmente.

O banco vazio deve negar acessos até que `firestore.rules` seja publicado.

## 7. Preparar o ambiente local

Requisitos:

- Node.js `>=22.13.0`;
- Java 21 para o emulador do Firestore;
- Firebase CLI 14.27.0, usada via `npx` para manter a versão reproduzível.

Na raiz do projeto:

```powershell
npm install
Copy-Item .env.example .env.local
npx --yes firebase-tools@14.27.0 login
npx --yes firebase-tools@14.27.0 projects:list
npx --yes firebase-tools@14.27.0 use --add
```

No último comando, selecione o projeto de desenvolvimento. Ele cria
`.firebaserc`, que está ignorado pelo Git.

Preencha `.env.local` com os dados do aplicativo Web:

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=SEU_PROJECT_ID.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=SEU_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_APP_CHECK_SITE_KEY=
VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN=false
```

Nunca adicione `.env.local`, token de depuração ou JSON de conta de serviço ao
Git. O arquivo `.env.example` contém somente nomes e exemplos vazios.

## 8. Entender o modelo de dados

```text
users/{uid}/medications/{medicationId}
  name
  amount
  unit
  mode
  intervalHours OU times
  startsAt
  durationDays
  notes (opcional)
  privateNotifications
  createdAt
  updatedAt
  syncState: uploading | ready

users/{uid}/medications/{medicationId}/doses/{doseId}
  scheduledAt
  status: pending | taken | skipped
  recordedAt (somente taken/skipped)
  createdAt
  updatedAt
```

Não existe um documento legível em `users/{uid}`. Não existem coleções globais
de medicamentos, convites ou compartilhamentos.

`syncState` evita mostrar um tratamento parcialmente enviado. O cliente:

1. cria o tratamento como `uploading`;
2. grava as doses em lotes de no máximo 400 operações;
3. muda para `ready`;
4. só então o tratamento aparece na interface.

Uma alteração de dose também atualiza o `updatedAt` do tratamento para disparar
a atualização nos demais aparelhos.

## 9. O que as regras permitem

O arquivo [`firestore.rules`](../firestore.rules) contém a política efetiva.

### Política de caminho

- `request.auth` é obrigatório.
- O `request.auth.uid` deve ser idêntico ao `{userId}` do caminho.
- O documento `users/{uid}` é sempre negado.
- Qualquer caminho não listado é negado pela regra final.
- Consultas globais `collectionGroup("medications")` são recusadas.

### Política de esquema

- Campos obrigatórios precisam existir.
- Campos inesperados são recusados.
- Nome, unidade e notas têm limites de tamanho.
- Quantidade, duração e intervalo têm tipo e faixa.
- `interval` exige `intervalHours` e proíbe `times`.
- `times` exige a lista de horários e proíbe `intervalHours`.
- Datas precisam ser `timestamp`.
- Estados aceitos são listas fechadas.

### Política de alteração

- `createdAt` do tratamento não pode mudar.
- Depois de criado, o tratamento só aceita alteração em `syncState` e
  `updatedAt`.
- `syncState` pode avançar de `uploading` para `ready`, mas não voltar.
- `createdAt` e `scheduledAt` de uma dose não podem mudar.
- Uma dose só pode alterar `status`, `recordedAt` e `updatedAt`.
- Dose pendente não pode ter `recordedAt`; tomada ou pulada precisa ter.

As regras não confiam em botões escondidos nem no JavaScript do navegador. Uma
pessoa pode alterar o cliente, mas o servidor repetirá todas essas verificações.

## 10. Rodar os testes de segurança

Execute:

```powershell
npm run test:rules
```

O teste sobe um Firestore Emulator isolado e verifica:

1. a conta Alice cria, lista e lê os próprios dados;
2. Bob não lê, lista, sobrescreve nem apaga dados de Alice;
3. usuário anônimo não lê;
4. caminhos desconhecidos são negados;
5. consulta global é negada;
6. campos inesperados e agendas inconsistentes são negados;
7. o fluxo `uploading` → `ready` é aceito;
8. horários e datas de criação não podem ser adulterados;
9. Bob não cria dose no tratamento de Alice.

Depois rode a verificação completa:

```powershell
npm run verify:firebase
```

Nenhuma publicação deve continuar se um desses testes falhar. A referência
oficial sobre testes é [Firebase Security Rules Unit Testing][rules-tests].

## 11. Publicar as regras antes do site

Confirme visualmente qual projeto está selecionado:

```powershell
npx --yes firebase-tools@14.27.0 use
npx --yes firebase-tools@14.27.0 projects:list
```

Publique somente regras e índices:

```powershell
npx --yes firebase-tools@14.27.0 deploy --only firestore:rules,firestore:indexes
```

No console, abra **Firestore > Rules** e confirme:

- horário da publicação;
- projeto de desenvolvimento correto;
- regra final `allow read, write: if false`;
- ausência de regra temporária por data.

Só depois disso teste o site com variáveis Firebase.

## 12. Configurar o App Check

Use o [reCAPTCHA Enterprise com App Check][app-check-enterprise]:

1. No Google Cloud Console do mesmo projeto, crie uma chave de site reCAPTCHA
   Enterprise do tipo Web.
2. Cadastre apenas os domínios usados:
   - `localhost` apenas para desenvolvimento;
   - `SEU_PROJECT_ID.web.app`;
   - `SEU_PROJECT_ID.firebaseapp.com`;
   - domínio próprio futuro.
3. Em **Firebase > App Check**, registre o aplicativo Web com essa chave.
4. Coloque a chave pública em
   `VITE_FIREBASE_APP_CHECK_SITE_KEY`.
5. Em desenvolvimento, defina
   `VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN=true`, abra o console do navegador,
   copie o token gerado e registre-o em **App Check > Manage debug tokens**.
6. Depois do registro, volte a variável para `false`.
7. Publique a prévia com App Check em modo de monitoramento.
8. Observe requisições válidas e inválidas.
9. Somente depois de validar Chrome, Safari/iPhone, Android e PWA, aplique
   enforcement para Firestore e Authentication, se disponível para o produto.

App Check reduz abuso de clientes falsos; ele não substitui Authentication nem
Security Rules. Tokens de depuração são segredos operacionais e nunca podem ser
commitados.

## 13. Publicar primeiro em um canal de prévia

Com `.env.local` preenchido:

```powershell
npm run verify:firebase
npx --yes firebase-tools@14.27.0 hosting:channel:deploy cloud-accounts --expires 7d
```

O comando gera uma URL temporária. Não use dados reais nessa fase.

### Roteiro obrigatório em dois perfis

Use dois perfis de navegador ou dois aparelhos:

1. Entre como Alice.
2. Cadastre `TESTE ALICE — NÃO É MEDICAÇÃO REAL`.
3. Abra em outro aparelho com a mesma conta Alice e confirme a sincronização.
4. Saia.
5. Entre como Bob.
6. Confirme que nenhum tratamento de Alice aparece.
7. Cadastre `TESTE BOB — NÃO É MEDICAÇÃO REAL`.
8. Volte a Alice e confirme que o tratamento de Bob não aparece.
9. Marque e desmarque doses nos dois aparelhos da mesma conta.
10. Teste exportação.
11. Teste apagar todos os dados da conta.
12. Confirme no console que os caminhos estão em `users/{uid}` distintos.
13. Teste Safari no iPhone, Chrome no Android e instalação na tela inicial.
14. Confirme que sair da conta remove imediatamente a rotina da interface.
15. Confirme que o histórico não aparece em logs, URLs, analytics ou mensagens
    de erro.

Se qualquer dado atravessar contas, pare a publicação e trate como P0.

## 14. Migração do modo local

Ao entrar pela primeira vez, o site pode encontrar tratamentos antigos em
`dose-em-dia:v1`.

- O usuário precisa confirmar a transferência.
- A mensagem deve ser aceita somente se os dados realmente pertencem à pessoa
  conectada.
- Os dados locais só são removidos depois do envio completo.
- IDs já existentes recebem um ID novo em vez de sobrescrever a nuvem.
- Se houver falha, a cópia local permanece.
- “Agora não” mantém os dados locais e permite iniciar depois pelos Ajustes.

Como dados legados não possuem um dono verificável, a migração nunca deve ser
automática em aparelho compartilhado.

## 15. Publicar em produção

Somente depois do roteiro anterior:

```powershell
npx --yes firebase-tools@14.27.0 deploy --only hosting
```

O `predeploy` configurado em `firebase.json`:

1. executa os testes de regras;
2. gera o build específico para Firebase Hosting.

Os cabeçalhos do Hosting aplicam CSP, bloqueio de iframe, `nosniff`, política de
referência, política de permissões e cache seguro.

Depois da publicação:

1. verifique o certificado HTTPS;
2. confira o login e logout;
3. confira os cabeçalhos no DevTools;
4. confira os indicadores do App Check;
5. repita o teste Alice/Bob;
6. mantenha o GitHub Pages local até decidir o redirecionamento definitivo.

## 16. Variáveis do GitHub Pages

O workflow aceita `VITE_FIREBASE_*` como **Repository variables**, mas elas
devem permanecer vazias durante a validação. Sem essas variáveis, o GitHub Pages
continua local.

Se, após a validação, houver uma necessidade real de ativar login no GitHub
Pages:

1. configure o fluxo de redirect conforme a documentação oficial;
2. adicione `generosorafa.github.io` aos domínios autorizados;
3. teste especificamente Safari/iOS;
4. adicione as variáveis em **GitHub > Settings > Secrets and variables >
   Actions > Variables**;
5. nunca adicione service account ou token de debug.

A recomendação deste projeto é usar Firebase Hosting para a versão com conta.

## 17. Operação e resposta a incidentes

Antes de dados reais:

- defina responsável técnico e responsável por privacidade;
- exija MFA dos administradores;
- revise acessos ao projeto mensalmente;
- não copie dados de saúde em tickets ou chats;
- crie canal privado para relatos;
- documente rotação/revogação de credenciais;
- configure alertas de orçamento;
- avalie backups gerenciados e teste restauração;
- registre mudanças de regras em pull requests;
- mantenha dependências atualizadas;
- tenha procedimento para desativar o frontend e revogar acessos.

Em suspeita de acesso entre contas:

1. interrompa novas gravações/publicação;
2. preserve logs administrativos sem adicionar dados clínicos;
3. publique regra de bloqueio total se necessário;
4. identifique período, caminhos e contas potencialmente afetados;
5. envolva imediatamente responsáveis jurídico e de privacidade;
6. corrija, teste no emulador e só então restaure o serviço;
7. cumpra os deveres de comunicação definidos pela avaliação jurídica.

Uma regra emergencial de bloqueio total é:

```text
match /{document=**} {
  allow read, write: if false;
}
```

## 18. Checklist de liberação

- [ ] Projeto de desenvolvimento separado.
- [ ] Região do Firestore confirmada antes da criação.
- [ ] Google Auth com e-mail de suporte correto.
- [ ] Domínios autorizados mínimos.
- [ ] `.env.local` fora do Git.
- [ ] Nenhuma conta de serviço no navegador ou repositório.
- [ ] `npm run verify:firebase` verde.
- [ ] Regras publicadas antes do frontend.
- [ ] App Check monitorado em todos os navegadores alvo.
- [ ] Teste Alice/Bob aprovado.
- [ ] Exclusão e exportação aprovadas.
- [ ] Nenhum dado de saúde em analytics/logs.
- [ ] MFA e privilégio mínimo em contas administrativas.
- [ ] Alertas de orçamento configurados.
- [ ] Política de privacidade, termos e revisão jurídica concluídos.
- [ ] Projeto de produção criado somente após a validação.
- [ ] Integração de Agenda continua separada do login.

[firebase-console]: https://console.firebase.google.com/
[firestore-locations]: https://firebase.google.com/docs/firestore/locations
[rules-conditions]: https://firebase.google.com/docs/firestore/security/rules-conditions
[rules-tests]: https://firebase.google.com/docs/rules/unit-tests
[google-signin]: https://firebase.google.com/docs/auth/web/google-signin
[redirect-best-practices]: https://firebase.google.com/docs/auth/web/redirect-best-practices
[app-check-enterprise]: https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider
[api-keys]: https://firebase.google.com/docs/projects/api-keys
