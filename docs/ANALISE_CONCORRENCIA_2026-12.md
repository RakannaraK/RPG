# Análise de concorrência — dezembro de 2026

Feita em 11/12/2026, a pedido do dono: procurar concorrentes além do LICH e do Syncord e ver o que melhorar para competir. LICH e Syncord estão em `docs/PLANO_LANCAMENTO.md`, seção 1.

A pesquisa foi feita só em páginas públicas. Reddit, Instagram, TikTok e Play Store quase não aparecem na busca. Por isso há poucos sinais de usuários, e os números abaixo são os que cada site declara.

## 1. Quem são

| Concorrente | O que é | Tração (declarada) | O que faz melhor que nós |
|---|---|---|---|
| **ERPG / Mini Kraken** (erpg.app, antigo Arkanus) | Mesa completa no navegador: fichas com fórmulas, mesa 2D e 3D, calendário, chat, tela do mestre | Mais de 90 mil fichas; bot em 33,1 mil servidores de Discord | Bot e Atividade de Discord, app Android, integração com Foundry e Owlbear, modelos prontos de Ordem Paranormal, Tormenta20 e D&D 5e |
| **Ordo Realitas** | Bot de Discord de fãs de Ordem Paranormal: ficha por comando, duelos | 606 servidores, 117,6 mil usuários | Tudo sem sair do Discord |
| **C.R.I.S.** | Plataforma de Ordem Paranormal: fichas, mesas e homebrew compartilhado | 25,8 mil membros no Discord | Comunidade inteira de um sistema só |
| **Apps de Tormenta20** (oficial e "Fichas T20") | Ficha e dados no celular | Oficial: mais de 50 mil downloads, nota 3,8 (não conferido em primeira mão) | App nativo na Play Store |
| **Tavernando** | Agenda para achar mesas e jogadores, e loja de produtos de RPG | 12 mil acessos num evento | Descobrir mesa e jogador |
| **Foundry VTT** (sistema de fã de Ordem Paranormal 2e) | Mesa paga, instalada no computador | Não achei | Quem já joga em Foundry não sai fácil |

O que mais pesa é o **ERPG**. Ele faz quase tudo o que fazemos e já está dentro do Discord. O plano grátis dele tem limite: 10 fichas, 5 campanhas, 2 cenas e 5 MB. Acima disso, o apoio custa de 5 a 12 dólares por mês.

## 2. Onde já ganhamos (usar na divulgação, sem citar nome de concorrente)

- **Sem limite no grátis**: fichas, mesas e cenas à vontade.
- **Voz e vídeo dentro da mesa**, sem Discord. Agora também com tela compartilhada e "modo mesa" (F70).
- **Paredes, portas e luz** no mapa. O ERPG só mostra névoa.
- **Qualquer sistema sem programar**, com fórmulas.
- **Comunidade** para publicar sistema, ficha, criatura, extensão e arte, e para anunciar mesa procurando jogador. Isso já existe.
- **Três idiomas** (português, inglês e espanhol).
- **Entrar na mesa sem criar conta**. Só funciona depois que o dono ligar o login anônimo no Supabase (pendência do lançamento).

## 3. Onde perdemos e o que fazer

Os itens estão em ordem de prioridade: primeiro o que traz mais gente pelo menor esforço.

| # | O quê | Por quê | Esforço | O que depende do dono |
|---|---|---|---|---|
| 1 | **Rolagens no canal do Discord**: o mestre cola o link de um webhook do canal e as rolagens da mesa aparecem lá | O público mora no Discord (33 mil servidores do Mini Kraken). Leva o nome do site a cada rolagem | Pequeno a médio: tabela que só o mestre vê, envio pelo servidor (o link do webhook nunca vai para o navegador dos jogadores) | Nada |
| 2 | **Modelos prontos de Ordem Paranormal, Tormenta20 e D&D 5e** | É o que o jogador procura primeiro. Hoje temos 3 modelos genéricos e o bestiário do D&D 5e | Médio: montar cada sistema no nosso próprio editor. D&D 5e pelo SRD, que é de licença aberta (CC-BY). OP e T20 só com regras e cálculos, sem copiar texto dos livros | Confirmar na revisão jurídica |
| 3 | **Entrar com Discord** | Um clique em vez de e-mail e senha. Combina com o item 1 | Pequeno no código | Criar o app no portal de desenvolvedor do Discord e colar as chaves no Supabase |
| 4 | **App na Play Store**, empacotando o site que já existe | Quem procura "ficha de RPG" na loja não nos acha | Pequeno no código, depois do domínio próprio (o app fica preso ao domínio) | Conta de desenvolvedor Google (US$ 25, paga uma vez) e o domínio |
| 5 | ~~**"Procurar mesa"**~~: **já existe** desde a F51 (o mestre anuncia a mesa na Comunidade e responde pedidos de vaga). Falta só divulgar | Traz jogador novo que ainda não tem grupo | Nenhum | Nada |
| 6 | **Importar ficha e mapa** de Foundry, Owlbear ou Roll20 | Ajuda a trazer quem já joga em outro lugar | Grande: cada formato é diferente | Nada. Deixar para depois do lançamento |
| 7 | **Atividade de Discord**: a mesa aberta dentro da call | É o maior trunfo do ERPG | Grande: exige aprovação do Discord e outro modo de login | Conta e aprovação no Discord. Só vale a pena depois de ter usuários |

Já feito na F70, inspirado no Syncord:

- modo mesa na chamada (cada um em volta do mapa, com o mestre na cabeceira);
- compartilhar tela;
- rolagens dentro do chat;
- botão "Instalar o app".

Andamento em 11/12/2026 (F71, `docs/FASE71_DISCORD_E_MODELOS.md`):

| # | Situação |
|---|---|
| 1 | Feito. Banco pronto; o mestre cola o link na aba Membros |
| 2 | Feito o modelo "Fantasia 5e (SRD 5.1)", sem a marca D&D. Ordem Paranormal e Tormenta20 esperam a revisão jurídica |
| 3 | Feito. Aparece quando o dono ligar o Discord no Supabase e criar `VITE_LOGIN_DISCORD=1` no Render |
| 4 | Passo a passo em `docs/PLAY_STORE.md`. Depende do domínio e da conta Google |
| 5 | Já existia (F51) |
| 6 | Importar personagem 5e do Foundry pelo "Importar ficha". Owlbear e Roll20 não exportam personagem de graça |
| 7 | O que exige está em `docs/DISCORD_ATIVIDADE.md`. Fica para depois do lançamento |

## 4. Recomendação

Antes do lançamento de 11/01/2027, fazer os itens **1 e 3**, porque juntos colocam o site dentro do Discord com pouco esforço. Fazer também o **2**, começando pelo D&D 5e SRD, que não tem risco jurídico.

O **4** entra assim que o domínio estiver pronto. Os itens **5 a 7** ficam para depois de medir o lançamento (meta: 50 mesas ativas até 07/03/2027).

## Fontes

- ERPG: https://erpg.app/ e https://erpg.app/pricing
- Bot Mini Kraken: https://discordbotlist.com/bots/mini-kraken
- Ordo Realitas: https://discordbotlist.com/bots/ordo-realitas
- C.R.I.S.: https://discord.com/servers/c-r-i-s-ordem-paranormal-1024034430169395292
- Fichas T20: https://play.google.com/store/apps/details?id=com.augusplay.ficha_t20_v02
- Tavernando: https://mercadoeconsumo.com.br/06/10/2026/ecommerce/tavernando-lanca-marketplace-para-produtos-e-servicos-de-rpg/
- Ordem Paranormal 2e no Foundry: https://foundryvtt.com/packages/ordem-paranormal-2e
- Artigo SBGames (nenhuma mesa virtual atende tudo; barreira de idioma e de custo no Brasil): https://sol.sbc.org.br/index.php/sbgames/article/view/45569
