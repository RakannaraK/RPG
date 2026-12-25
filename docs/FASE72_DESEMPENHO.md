# Fase 72 — Segurança e desempenho (banco, tráfego e computador fraco)

Decisões fechadas. Nenhum recurso sai, nenhuma dependência nova entra. Quem executa um pacote só mexe nos
arquivos do pacote. Texto novo de tela em português dentro de `t()`; **não** editar `src/i18n/{en,es}`.

## Medido antes (commit b0a74ab, dados simulados: 6 pessoas, 5 fichas)

| Página | Consultas ao abrir | Repetidas | Canais / assinaturas | Consultas ao voltar para a aba |
|---|---|---|---|---|
| Painel | 26 | 13 | 1 / 1 | 14 |
| Mesa | 20 | 2 | 11 / 17 | 11 |
| Sessão | 76 | 35 | 16 / 42 | 55 |
| Mapa | 61 | 25 | 14 / 33 | 38 |
| Ficha | 38 | 2 | 4 / 6 | 12 |

A linha da ficha não vale: o servidor falso devolvia todas as fichas e a página abria com erro. Refeita em "Como ficou", assim
como a volta para a aba, contada lá só nos 2 primeiros segundos.

Banco local com 300 mesas e 180 mil rolagens (ms por consulta, antes → depois do SQL): combatentes 90 → 0,8;
rolagens da sessão 37 → 0,6; atributos de uma ficha 31 → 0,5; itens 18 → 0,3; tokens 16 → 0,3.

## Pacote A1 — cards da sessão e combate
`src/hooks/useSessaoFichas.js`, `src/hooks/usePools.js`, `src/hooks/useEncontro.js`, novo `src/lib/linhasFicha.js` + teste.

1. `useSessaoFichas` guarda as **linhas cruas** (`fichas` e `porFicha[id][tabela]`) e monta os cards com `useMemo`.
   Mudar o sistema só refaz a conta, não consulta de novo. Card cuja ficha, linhas e sistema não mudaram é reaproveitado
   (WeakMap de módulo pela referência das linhas).
2. Lista de fichas filtrada no banco: `.or('tipo_ficha.neq.criatura,origem_id.not.is.null,forma_de_id.not.is.null')`.
3. Evento de `fichas`: **mesclar** `payload.new` na linha (nunca substituir: coluna grande que não mudou não vem). Ficha
   nova, ou `forma_ativa_id` que aponta para linhas não carregadas: carga completa. Evento de tabela filha: juntar as
   fichas afetadas por 250 ms e buscar **só aquela tabela, só daquelas fichas**. Limpar timers ao desmontar.
4. Assinaturas das filhas com `filter: ficha_id=in.(ids)` num canal próprio, refeito quando a lista de ids muda (acima de
   100 ids, sem filtro). Todas as chaves primárias são `id`, então o DELETE de filha já não trazia `ficha_id`: nada se perde.
   A recarga ao reconectar continua.
5. `useEncontro`: aplicar o payload (INSERT/UPDATE do encontro aberto = inserir ou mesclar sem duplicar; DELETE = tirar por
   `old.id`), mantendo as condições embutidas no combatente. Condição de combatente fora da lista é ignorada. `combatentes`
   ganha `filter: encontro_id=eq.<id>` para INSERT/UPDATE e uma assinatura de DELETE sem filtro. Recarga só ao reconectar.
   Isso também conserta o combatente removido que ficava na tela dos outros.

## Pacote A2 — mapa: canal único, arraste e imagens
`src/lib/canalMapa.js` (novo, + teste), `useMapas`, `useTokensMapa`, `useDesenhosMapa`, `useVfxMapa`, `components/mapa/CamadaTokens.jsx`,
`components/mapa/PainelCenas.jsx`, `src/lib/imageUtils.js` e todo arquivo que chama `.upload(`.

1. **Defeito confirmado:** o nome do canal levava `useId()`, que muda com o caminho da navegação (link direto = `tokens-…-r9`;
   vindo da mesa = `tokens-…-rg`). Arraste, ping, régua e `recarregar` não chegavam. Agora todo broadcast do mapa passa por
   **um canal privado por mesa**, `mapa:<mesaId>` (`config: { private: true, broadcast: { self: false } }`, com
   `await supabase.realtime.setAuth()` antes), compartilhado por contagem de uso. O tópico `vfx-<mesa>` deixa de existir;
   `enviarVfx` usa `httpSend` no canal privado. Payload leva `mapa` (id da cena) onde a cena importa; quem ouve ignora outra cena.
   Validar o que chega (números finitos, textos curtos): membro da mesa também pode mandar lixo.
2. Arraste e régua a cada **150 ms** (era 66). O token arrastado por outra pessoa desliza com `transition: transform 150ms linear`
   (em `style`, nunca no que eu arrasto, desligado com movimento reduzido). Token **oculto não transmite** arraste.
3. `useMapas`: UPDATE de cena conhecida mescla `payload.new`; `fetchAll` só para INSERT, DELETE, id desconhecido ou `recarregar`.
4. Desenhos: sai a assinatura de DELETE sem filtro (cada traço apagado ia para o site inteiro); quem apaga avisa por broadcast
   `desenhos_apagados` com os ids (ou `todos_de`).
5. Uploads com `cacheControl: '31536000'`. Conferir antes que o caminho muda a cada envio; se algum sobrescreve o mesmo
   caminho, esse fica como está.
6. Miniatura de cena: `<path>.mini.webp` (ou jpg), lado 160, gerada junto; `PainelCenas` usa com `loading="lazy"` e volta à
   original se faltar. Apagar junto com a cena.
7. `redimensionarImagem`: devolver o original só se tiver até 300 KB; acima disso recomprimir em webp, e ficar com o menor.

## Pacote B — consultas repetidas
`context/AuthContext.jsx`, `context/PreferenciasContext.jsx` (só gravação), `hooks/{usePerfil,useRolagem,useMembrosMesa,useMesa,useMinigames,useChatMesa,useSessoes,useCinematicas,useSeguranca,useTrilha,useSistema}.js`,
`components/dados/{FeedRolagens,RoladorGenerico}.jsx`, `components/mesa/PainelBestiario.jsx`, `pages/{FichaPage,SessaoPage,OverlayPage}.jsx`, `components/ficha/layout/CabecalhoPersonagem.jsx`.

1. `AuthContext`: manter o objeto de sessão quando o usuário é o mesmo (`USER_UPDATED` passa sempre).
2. `useMesa`: contar membros com uma consulta só. `usePerfil`: guardar a promessa. `useRolagem`: usar `usePerfil`.
   `useMembrosMesa`: promessa por mesa, 30 s, limpa em `recarregar` e onde membro muda.
3. `FichaPage`: tela de "carregando" só quando ainda não há ficha; `CabecalhoPersonagem` acompanha PV atual e máximo quando mudam.
4. `SessaoPage`: Notas e Desafios só montam quando abertos pela primeira vez.
5. `useSistemaBase(mesaId)` (uma consulta) para `RoladorGenerico` e `PainelBestiario`. `useMinigames`: só as colunas usadas.
6. `OverlayPage`: `setTimeout` que se reagenda: 3 s em combate, 10 s fora; aba escondida não consulta e busca ao voltar;
   link inválido tenta de novo a cada 60 s.
7. Volume: aplica na hora, grava 400 ms depois do último movimento (e ao esconder a página).
8. Ao reconectar, buscar o que se perdeu: chat, feed, sessões, cinemática, segurança e trilha.

## Pacote C — computador fraco
`theme/*.css`, `lib/{personalizacao,ambiente,diceRenderer,visao}.js`, `components/ui/{EfeitosAmbiente,BarraTopo,…com backdrop-blur}`,
`components/mapa/{CamadaAtmosfera,CamadaVfx,CamadaLuz,CamadaVisao,…}`, `components/mesa/PainelChat.jsx`, `components/preferencias/Aparencia.jsx`,
`hooks/useChamada.js`, `pages/{MesaPage,MapaPage}.jsx`.

1. **Efeitos "Automático"** (novo padrão): completos em máquina boa, sutis em máquina fraca (`hardwareConcurrency <= 4` ou
   `deviceMemory <= 4`). Escolha explícita da pessoa sempre vence. Efeitos que não são completos põem `data-leve` no `<html>`.
2. `data-leve`: sem `backdrop-filter` (fundo opaco no lugar), sem grão com `mix-blend-mode`, sem animação infinita decorativa,
   `devicePixelRatio` 1 nos canvas. Alto contraste e legibilidade continuam valendo.
3. Para todos: tocha e anel da vez em `steps()` (cerca de 5 repinturas por segundo); partículas de fundo paradas no mapa e no
   overlay; atmosfera com DPR até 1,25; limiar de "sofrendo" de 60 para 45 ms.
4. Chamada: câmera 480×360 a 20 qps e teto de 250 kbps por par; tela até 1280×720 a 10 qps com `contentHint = 'detail'`.
5. Chat: `Intl.DateTimeFormat` de módulo e lista em componente `memo` (digitar não refaz a lista).
6. Luz e visão: caminho guardado por posição num `WeakMap` do array de paredes; só a fonte que andou recalcula; nada se a cena
   não tem escuridão.
7. Dado 3D: `drawImage(..., 64, 64)` (hoje sai cortado em tela com escala); no feed, 3D só nas 5 cartas mais novas.
8. `MesaPage`: `React.lazy` para as abas pesadas (sistema, enciclopédia, bestiário, escudo, cinemáticas, atlas).

## Fica para o dono decidir
Limpeza de rolagens antigas (apaga dados) e o cabeçalho de cache no Render.

# Como ficou (2026-12-25)

Medido no navegador com o mesmo servidor falso para as duas versões (6 pessoas, 5 fichas), comparando `b0a74ab` com a F72.
Nada foi testado ainda com contas reais em dois computadores.

SQL aplicado no Supabase em 2026-12-25: nenhum registro mudou; como membro comum, entrar no canal do mapa da própria mesa,
rolar e salvar a ficha funcionam, e o canal de outra mesa é recusado.

## Consultas ao banco

| Situação | Antes | Depois |
|---|---|---|
| Abrir o painel / a mesa | 26 / 20 | 13 / 17 |
| Abrir a sessão / o mapa / a ficha | 76 / 61 / 52 | 38 / 36 / 45 |
| Voltar para a aba do navegador (sessão / mapa / ficha) | 36 / 19 / 6 | 0 / 0 / 0 |
| Salvar a vida na ficha | 15 | 3 |
| Vida de um personagem muda, por tela aberta na sessão | 11 | 0 |
| 10 gastos de recurso seguidos, por tela aberta | 110 | 1 |
| Dano num inimigo, por tela aberta | 2 | 0 |

Quem fica mais de 5 s fora da aba refaz na volta só o que não tem tempo real (`useAoVoltar`): membros, papel, estado da sessão e,
na página da ficha, a própria ficha (2 consultas). Antes a ficha voltava com a vida velha, e salvar apagava o dano levado no mapa.

Tempo no banco com 300 mesas e 180 mil rolagens (cópia local): combatentes 90 → 0,8 ms; rolagens da sessão 37 → 0,6 ms;
atributos 31 → 0,5 ms; itens 18 → 0,3 ms.

## Computador fraco (processador 4x mais lento, página parada)

| Tela | Antes | PC bom | PC fraco (automático) |
|---|---|---|---|
| Painel | 9% | 8% | 0,2% |
| Sessão | 19% | 21% (sem ganho) | 3% |
| Mapa com chuva e neblina (mediana de 3) | 10% | 8% | 6% |

A mesa baixa 1.000 KB de código no lugar de 1.363 KB.

## O que mudou em relação ao desenho acima

- Lista de membros: a memória compartilhada vale 5 s, não 30 s.
- Preferência de efeitos: o `'completos'` antigo era o padrão gravado sem escolha, então conta como automático. Quem escolhe
  "Completos" hoje grava `'sempre'`.
- Linha apagada (item, habilidade, classe) avisa a sessão por `fichas.updated_at` (gatilho `avisar_ficha_da_saida`).
- `useMapas` não mescla o eco da própria gravação por 5 s: o evento atrasado apagava um traço de névoa.
- Cena em preparo não transmite arraste, régua nem ping. Arraste abandonado some em 10 s.
- Efeitos sutis no mapa: 20 quadros por segundo, dormindo entre eles.

## Segurança (`sql/fase72_seguranca.sql`)

Cada ataque foi feito numa cópia local do banco: funcionava antes e é barrado depois. O uso normal continua passando.

1. Importar sistema gravando linhas no sistema de outra mesa.
2. Encher o banco com linhas gigantes: teto por linha (256 KB; mapas, sistemas e publicações 1,5 MB; rolagens 64 KB).
3. Rajadas: 150 rolagens e 60 mensagens por minuto por pessoa. A hora é a do servidor.
4. Rolagens em excesso derrubando o Discord de todos: 25 envios por minuto por mesa. Ninguém apaga rolagem avulsa.
5. Arraste, ping e efeitos do mapa iam por canal aberto: agora canal privado, só para membros.
6. Armazenamento: 100 MB e 600 arquivos por pessoa.
7. Publicação nascendo com curtidas falsas; ficha virando "forma" da ficha de outra pessoa.
8. Pessoa expulsa voltava com o mesmo convite: agora o código troca.
9. Pedir e cancelar vaga em laço enchia o mestre de avisos.

Armadilha que a revisão pegou: medir `pg_column_size(NEW)` num gatilho BEFORE regrava as colunas grandes a cada UPDATE
(55 KB para mudar a vida). O certo é medir uma cópia, `ROW(NEW.*)` (384 bytes).

## O que fica em aberto

- Dono, no Render: `Permissions-Policy` (hoje bloqueia câmera e microfone; sem microfone ninguém entra na chamada) e cache de `/assets/*`. Textos prontos em
  `docs/SEGURANCA_AUDITORIA_2026-09.md`.
- Dono: publicar de novo a Edge Function `turn-credenciais` (credencial de 5 h no lugar de 12 h), se o TURN já estiver no ar.
- Imagens de verbete, cinemática, item e avatar trocado ficam no Storage depois de apagadas e contam na cota. Uma limpeza de
  arquivos sem uso precisa conferir fichas duplicadas, que dividem a mesma imagem.
- O Realtime ainda aceita canais públicos de quem tem a chave pública. Fechar exige tornar privados os canais que restam.
- `useCardsDaMesa` não passa `config_layout.estados`: estados da F24.4 (Fome etc.) não aparecem nem contam no card da sessão.
- A página da ficha não ouve o tempo real. Se ela ficar visível em outra tela enquanto o mestre aplica dano no mapa, salvar a
  vida ainda grava por cima. Com a aba escondida, já relê na volta.
- Limpeza de rolagens antigas (apaga dados): decisão do dono.
