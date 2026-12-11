# Colocar o Dado & Pena na Play Store

Proposta 4 de `docs/ANALISE_CONCORRENCIA_2026-12.md`. O app da loja é o próprio site dentro de uma "casca" Android (TWA). Não há código novo para manter: toda mudança no site já aparece no app.

O site já está pronto para isso: `public/manifest.json` tem nome, cores, ícones de 192 e 512 px e ícone adaptável.

## Antes de começar

1. **Domínio próprio no ar.** O app fica preso ao endereço do site. Se o domínio mudar depois, é preciso publicar o app de novo.
2. **Conta de desenvolvedor Google Play**: US$ 25, pagos uma vez, em play.google.com/console. Pede documento e verificação de identidade, o que leva alguns dias.
3. **Teste fechado obrigatório.** Conta pessoal nova precisa rodar um teste fechado com pelo menos 12 testadores por 14 dias seguidos antes de publicar para todo mundo. Para sair junto com o lançamento de 11/01/2027, o teste precisa começar até uns 25/12/2026. Os testadores do beta fechado servem.

## Passo a passo

1. Abra **pwabuilder.com**, digite o endereço do site (o domínio próprio) e clique em **Start**.
2. Clique em **Package for stores** → **Android** → **Generate Package**. Deixe as opções padrão; o nome do pacote pode ser, por exemplo, `br.dadoepena.app`.
3. Baixe o arquivo `.zip`. Ele traz:
   - o arquivo `.aab`, que vai para a loja;
   - a **chave de assinatura** (`signing.keystore`) e as senhas dela. **Guarde fora do computador**, num lugar seguro. Sem ela, nunca mais dá para atualizar o app;
   - o arquivo `assetlinks.json`.
4. Me mande **só o `assetlinks.json`**. A chave e as senhas ficam só com você. Eu coloco o arquivo em `public/.well-known/assetlinks.json`, faço o commit e confiro que ele abre em `https://<seu-domínio>/.well-known/assetlinks.json`. Sem esse arquivo, o app abre com uma barra de endereço em cima.
5. No Play Console, crie o app e preencha:
   - **Política de privacidade**: `https://<seu-domínio>/privacidade`;
   - **Segurança dos dados**: e-mail, nome de usuário e avatar (conta); fichas, mensagens e rolagens (conteúdo do app); nada vendido, nada de anúncio; dados cifrados em trânsito; o usuário pode pedir para apagar;
   - **Classificação indicativa**: responda o questionário (tem chat entre usuários);
   - **Público-alvo**: 13 anos ou mais. Fora do programa "Para famílias".
6. Envie o `.aab` em **Teste fechado**, adicione os 12 testadores ou mais e espere os 14 dias.
7. Depois, peça acesso à **Produção** e publique.

## Depois de publicado

- Mudanças no site entram no app sozinhas.
- Só é preciso gerar um `.aab` novo, com a mesma chave, se mudar o ícone, o nome ou o domínio.
