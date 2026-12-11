# Fase 70 — A mesa do grupo (inspirada no Syncord)

Pedida pelo dono em 2026-12-11: "implemente o que deixaria o projeto ainda melhor se baseando nesse concorrente". Análise do concorrente em `docs/PLANO_LANCAMENTO.md` ("Outro concorrente: Syncord").

O que o Syncord faz e nós já temos, e por isso fica fora: sessão marcada com confirmação de presença (`AgendaMesa`, F40), próxima sessão no painel (`DashboardPage`), ficha guardada na mesa e dado no chat pelo comando `/r`.

As decisões abaixo estão fechadas.

## Regras gerais

- Valem as regras do `NOTAS.md`, de `docs/FASE52_REDESIGN.md` (tokens, componentes de `src/components/ui/`, 12 px de fonte mínima, alvo de 24 px, foco visível, movimento reduzido) e as de texto de `docs/FASE66_MULTI_IDIOMA.md`.
- Executores em paralelo NÃO editam os dicionários (`src/i18n/en/*`, `src/i18n/es/*`). A tradução é a etapa final.
- Nenhuma dependência nova. Nenhum SQL novo.
- Dado de presença e de broadcast é dado não confiável: sempre passa pelo `normalizar*` de `src/lib/chamada.js`.

## A — Chamada: modo mesa, compartilhar tela e ampliar quadro

Arquivos: `src/lib/chamada.js` (com teste), `src/hooks/useChamada.js`, `src/components/chamada/BarraChamada.jsx`.

**Compartilhar tela:**
- Botão "Tela" nos controles da chamada. Só aparece se `navigator.mediaDevices?.getDisplayMedia` existir (no celular, em geral, não existe).
- `useChamada` ganha `telaLigada` e `alternarTela()`.
  - `getDisplayMedia({ video: true, audio: false })`.
  - A faixa de tela vai para o MESMO transmissor de vídeo que a câmera usa (`replaceTrack`, sem renegociar).
  - Enquanto a tela está ligada, ela tem prioridade: o transmissor de vídeo envia `c.tela || c.cam`. Isso vale também para as ligações novas, em `ofertar` e na resposta à oferta.
  - Quando a pessoa para pelo botão do próprio navegador (evento `ended` da faixa), volta para a câmera, se ela estiver ligada, ou para nada.
  - `sair()` para a faixa de tela.
  - Ligar ou desligar a câmera com a tela ligada só atualiza `c.cam`: não tira a tela do ar.
- A presença anuncia `tela: true`. `participantesDaPresenca` passa a ler `tela` como booleano estrito; teste em `chamada.test.js`.
- Erros:
  - a pessoa cancelou o seletor (`NotAllowedError` ou `AbortError`): nenhum aviso;
  - qualquer outro: `t('Não foi possível compartilhar a tela.')`.
- Sem áudio da tela: `// ponytail: tela sem som; som exige outra faixa e renegociar`.
- O quadro de quem compartilha mostra o vídeo com `object-contain`, sem espelhar, e o rótulo `t('Tela de {nome}', { nome })`.

**Ampliar quadro:**
- Clicar num quadro com vídeo (câmera ou tela) abre uma visão grande do mesmo fluxo, usando o `Modal` de `src/components/ui/` se ele aceitar conteúdo grande; senão, uma camada `fixed` com botão "Fechar", Esc e foco no botão.
- O quadro é um `<button>` com nome acessível `t('Ampliar {nome}', { nome })`.

**Modo mesa:**
- Botão "Modo mesa" nos controles (`aria-pressed`). A escolha fica em `localStorage` (`dp-chamada-modo`: `lista` ou `mesa`; padrão `lista`). A política de privacidade já cobre isso como "preferências".
- `lista` = o painel de hoje, sem mudança.
- `mesa`, em tela de 768 px ou mais:
  - os quadros ficam nas bordas da tela, e a página (o mapa, a sessão) fica no meio;
  - **o mestre senta na cabeceira**: quadro maior (cerca de 256 px de largura) no alto, centralizado, logo abaixo do cabeçalho da página;
  - os outros se dividem entre as colunas da esquerda e da direita (cerca de 192 px de largura), centralizadas na vertical, alternando esquerda e direita na ordem da lista;
  - os controles ficam numa pílula compacta presa embaixo, no centro. Conferir no `MapaPage` e no `SessaoPage` que ela não cobre barras de ferramentas existentes; se cobrir, subir a pílula ou colocá-la no canto inferior direito;
  - o contêiner é `pointer-events-none` e só os quadros e os controles recebem clique, para o mapa continuar usável;
  - quem é o mestre vem da lista de membros da mesa (o hook de membros que já existe, por exemplo `useMembrosMesa`), comparando com `usuarioId`. NUNCA da presença. Se a mesa tiver mais de um gestor, a cabeceira mostra o primeiro e os outros vão para as laterais. Se o mestre não estiver na chamada, a cabeceira fica vazia.
- `mesa` em tela menor que 768 px: uma faixa horizontal com rolagem logo abaixo do cabeçalho, com quadros de cerca de 144 px, e os controles junto.
- A detecção de quem fala (anel) continua nos dois modos.

## B — Rolagens dentro do chat

Arquivos: `src/components/mesa/PainelChat.jsx`, `src/lib/chatMesa.js` (com teste) e, para carregar as rolagens, preferencialmente o carregamento do `src/components/dados/FeedRolagens.jsx` extraído para um hook (`src/hooks/useRolagensMesa.js`) usado pelos dois. Se extrair for arriscado, um hook novo pequeno, com a mesma consulta.

- O chat mostra as mensagens e as rolagens da mesa na mesma linha do tempo, por `created_at`.
- **Rolagens**:
  - as 50 mais recentes da mesa, vindas só de `supabase.from('rolagens')` com a mesma consulta do feed (a RLS decide o que cada um vê);
  - tempo real por INSERT, com canal de nome com sufixo `useId()`;
  - nunca montar uma rolagem a partir de outra fonte.
- Função pura `linhaDoTempo(mensagens, rolagens)` em `chatMesa.js`: junta, ordena, marca o tipo e é estável em empate. Com teste.
- **Linha da rolagem**:
  - compacta, com ícone de dado, nome de quem rolou (a mesma resolução de nome/apelido do feed), rótulo se houver, notação e total em destaque;
  - crítico ou falha com a mesma marcação que o feed usa, se ele usa;
  - texto via `t('{nome} rolou {notacao}', …)` ou semelhante.
- A contagem de "não lidas" (`chat-visto-<mesa>`) continua contando só mensagens.
- A dica do campo de texto deixa de dizer que a rolagem vai "só para o feed": a rolagem agora aparece no chat e no feed.

## C — Instalar o app (celular e computador)

Arquivos: `src/lib/instalarApp.js` (com teste da parte pura), `src/main.jsx` (só o import do módulo, para não perder o evento), `src/components/ui/ComoInstalar.jsx`, `src/components/ui/MenuUsuario.jsx` e, só no trecho da pergunta "Funciona no celular?", `src/pages/AuthPage.jsx`.

- **`instalarApp.js`**:
  - ao ser importado, guarda o evento `beforeinstallprompt` (com `preventDefault`) e escuta `appinstalled`;
  - `estaInstalado()`: `matchMedia('(display-mode: standalone)')` ou `navigator.standalone`;
  - `plataformaDoAgente(ua)` é pura e devolve `ios`, `android` ou `computador`; com teste;
  - `useInstalarApp()` (com `useSyncExternalStore`) devolve `{ disponivel, instalado, instalar }`, e `instalar()` chama `prompt()` do evento guardado.
- **`ComoInstalar.jsx`**: um modal com os passos da plataforma atual, em 2 ou 3 linhas curtas cada:
  - iOS (Safari): Compartilhar → "Adicionar à Tela de Início";
  - Android (Chrome): menu ⋮ → "Instalar app" ou "Adicionar à tela inicial";
  - computador (Chrome ou Edge): ícone de instalar na barra de endereço ou menu → "Instalar Dado & Pena".
- **`MenuUsuario`**: item "Instalar o app", só se não estiver instalado. Se o evento existe, chama `instalar()`; senão, abre o `ComoInstalar`.
- **Página inicial**: na resposta de "Funciona no celular?", um botão discreto "Ver como instalar" abre o `ComoInstalar`. Não mudar mais nada na `AuthPage`.

## Fora desta fase (propostas para o dono decidir; ver `docs/ANALISE_CONCORRENCIA_2026-12.md`)

- Integração com Discord (rolagens no canal por webhook, login com Discord).
- Modelos prontos de sistema (D&D 5e SRD, Ordem Paranormal, Tormenta20).
- App na Play Store (empacotar o PWA).
- Lembrete antes da sessão.

## Como ficou

- **A**: `useChamada` ganhou `telaLigada`, `alternarTela` e `aplicarVideo`, que é o único lugar que escolhe `tela || cam` para todos os pares. Botão "Tela" e botão "Modo mesa". A cabeceira prefere o `mestre` ao `co-mestre`.
  - A pílula de controles do modo mesa ficou em `bottom-16` para não cobrir a barra inferior do `MapaPage`.
  - Ampliar usa o `Modal` (tamanho xl), que abre por portal e por isso funciona dentro da camada `pointer-events-none`.
- **B**: hook novo `useRolagensMesa`. O `FeedRolagens` não foi mexido, porque tem filtros, som e animação próprios.
  - Rolagens de modo (sucessos, abaixo de, faixas) mostram o texto de `descreverResultado` no lugar do total.
  - `agruparMensagens` abre grupo novo quando muda o tipo.
- **C**: o `public/manifest.json` já existia e não há service worker. O Chrome atual oferece instalar sem service worker. Onde o navegador não oferece, o item abre os passos.
  - iPad novo se identifica como Mac e cai nos passos de "computador" (`ponytail:` no código).

## Como foi conferido

- 1135 testes passam, lint sem erros (108 avisos antigos), build ok, 0 textos sem tradução.
- No navegador, com sessão falsa, REST simulado e o servidor de tempo real simulado por `page.routeWebSocket`:
  - chat com mensagens e rolagens intercaladas, "20 NATURAL" e "3 sucessos" certos, e a contagem de não lidas só com mensagens;
  - modo mesa com 4 pessoas: mestre na cabeceira, Ana e Caio à esquerda, Bia à direita;
  - "Tela" anuncia `tela: true`, o quadro vira "Tela de …", "Ampliar" abre o vídeo grande, e parar volta ao avatar;
  - faixa no celular (390 px);
  - "Ver como instalar" na página inicial.
- Falta testar com contas reais em dois navegadores: o vídeo da tela chegando de fato ao outro lado.
