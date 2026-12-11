# Fase 71 — Discord e modelo pronto 5e

Pedida pelo dono em 2026-12-11: fazer as propostas de `docs/ANALISE_CONCORRENCIA_2026-12.md`, em ordem de prioridade. Esta fase cobre as propostas 1 a 3. As decisões abaixo estão fechadas.

As regras gerais são as mesmas da F70:

- `NOTAS.md`, `docs/FASE52_REDESIGN.md` e as regras de texto da F66;
- executores não editam dicionários;
- nenhuma dependência nova.

## A — Rolagens no canal do Discord (proposta 1)

O banco já está pronto: `sql/fase71_discord_webhook.sql`, rodado e testado em 11/12.

- Tabela `webhooks_mesa (mesa_id PK, url, ativo, atualizado_em)`. Só o gestor da mesa (`sou_gestor`) lê e grava.
- O `CHECK` só aceita `https://(ptb.|canary.)discord(app).com/api/webhooks/<id>/<token>`.
- O gatilho `AFTER INSERT` em `rolagens` envia pelo `pg_net`:
  - o nome vem de `membros_mesa`/`profiles`;
  - o texto vai escapado e com `allowed_mentions` vazio;
  - uma falha no envio nunca impede a rolagem.
- `testar_webhook_mesa(p_mesa_id) → boolean` manda uma mensagem curta de teste. Para quem não é gestor, dá erro 42501.

Interface: `src/components/mesa/PainelDiscord.jsx`, na coluna da aba Membros do `MesaPage`, logo depois de `AnuncioMesa`, só para gestor e com a mesa não arquivada.

- Título "Rolagens no Discord". Descrição curta: "Cada rolagem da mesa aparece num canal do seu servidor."
- Passos (lista curta): no Discord, editar o canal → Integrações → Webhooks → Novo webhook → Copiar URL do webhook → colar aqui.
- Campos e botões:
  - campo `type="url"` para o link;
  - interruptor "Enviar rolagens" (`ativo`);
  - botões Salvar, "Mandar teste" (só com link salvo) e Remover (com `useConfirmar`).
- `src/lib/discord.js`: `webhookDiscordValido(url)` com a mesma regra do `CHECK`, e teste.
  - Erro `23514` vira "Esse link não é de um webhook do Discord.".
  - O teste mostra "Mensagem enviada. Confira o canal." Se der `false`, mostra "Salve um link primeiro.".

## B — Modelo pronto "Fantasia 5e (SRD 5.1)" (proposta 2)

- O nome NÃO usa a marca "D&D" nem "Dungeons & Dragons": a licença do SRD não cobre marcas.
- A descrição traz a atribuição exigida pela CC-BY-4.0, em inglês, com o texto oficial (ver ordem do executor).
- Conteúdo só do SRD 5.1, em português, no formato de export que `templates.js` já usa. O que o formato aceitar:
  - os 6 atributos;
  - perícias ligadas ao atributo;
  - testes de resistência, se houver onde;
  - bônus de proficiência por nível, se houver fórmula;
  - classes com dado de vida;
  - raças com bônus;
  - condições.
- Ligar ao bestiário SRD que já existe, se ele for por sistema.

## C — Entrar com Discord (proposta 3)

- Botão "Entrar com Discord" nos cartões de entrar e de criar conta.
  - Usa `supabase.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: origin + '/' } })`.
  - Só aparece com `VITE_LOGIN_DISCORD=1`: o provedor precisa ser ligado pelo dono no painel do Supabase.
- No cartão de criar conta, aparece junto o mesmo aviso de Termos e Privacidade.

## Fica com o coordenador

- Política de privacidade:
  - webhook: nome, rolagem e rótulo vão para o Discord quando o mestre liga;
  - login com Discord: recebemos nome, e-mail e avatar.
- Tradução, revisão e teste.
- A proposta 5 ("Procurar mesa") já existe desde a F51 (`AnuncioMesa`): corrigir a análise.

## Como ficou

- **A**: `PainelDiscord.jsx` e `lib/discord.js` (com teste).
  - SQL testado por papel numa transação desfeita:
    - jogador não grava, não lê e não testa;
    - mestre grava, lê e testa;
    - link fora do Discord é recusado;
    - o nome forjado pelo navegador é ignorado (vale o apelido da mesa);
    - texto escapado, sem menções.
  - No navegador simulado: recusa de link errado, salvar e "Mandar teste" funcionam.
- **B**: `src/templates/fantasia5e.js`. Entrou:
  - 6 atributos e 18 perícias;
  - 6 salvaguardas como perícias, porque o formato não tem outro lugar;
  - proficiência por `formula_proficiencia`;
  - CA (`10 + mod(destreza)`), iniciativa e deslocamento;
  - 12 classes e 9 raças com bônus.

  O que o formato não permite:
  - dado de vida e salvaguardas da classe vão só no texto;
  - condições ficaram de fora (os "estados" são medidores);
  - o meio-elfo ganha só +2 em Carisma.

  A criação real pela RPC `importar_sistema` foi testada como mestre numa transação desfeita: 6, 24, 9 e 12 linhas. O cartão do modelo mostra um texto curto, e a atribuição CC-BY fica na descrição do sistema criado. O bestiário SRD (`lib/srd5e.js`) deixou de usar a marca no nome.
- **C**: botão "Entrar com Discord" nos dois cartões, só com `VITE_LOGIN_DISCORD=1`. No navegador, o botão leva a `auth/v1/authorize?provider=discord` e volta para o site.
- Política de privacidade: item novo "Discord" e data de 11/12/2026.
- Play Store: passo a passo em `docs/PLAY_STORE.md`. Atividade do Discord: o que exige em `docs/DISCORD_ATIVIDADE.md` (fica para depois do lançamento).
- **D (proposta 6)**: importar personagem 5e exportado do Foundry pelo "Importar ficha". Owlbear não exporta personagem e o Roll20 só exporta no plano pago, por isso ficaram de fora.

## O que o dono precisa fazer

- **Login com Discord**:
  1. Criar o app em discord.com/developers. Em OAuth2, colocar o redirect `https://<projeto>.supabase.co/auth/v1/callback`.
  2. No Supabase, ir em Authentication → Providers → Discord e colar o Client ID e o Secret.
  3. Conferir se o endereço do site está em URL Configuration.
  4. No Render, criar `VITE_LOGIN_DISCORD=1`.
- **Rolagens no Discord**: nada. O mestre cola o link do webhook no painel da aba Membros.
