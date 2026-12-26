# NOTAS — Dado & Pena

Leia este arquivo antes de qualquer outro. Atualize ao fim de cada etapa. Limite: ~150 linhas (condensar, não acumular).
Última atualização: 2026-12-25.

## Estado

- Site de fichas de RPG + mesa virtual. React + Vite, JavaScript puro (sem TypeScript), Tailwind v3, Supabase (Postgres, RLS, Realtime, Storage), three + cannon-es (dados 3D), Vitest.
- Publicado: GitHub `RakannaraK/RPG`, deploy no Render a partir do `main`. Último commit de fase no ar: `5b56d91` (F72), enviado em 2026-12-25.
- Números da última conferência (F73): 1194 testes passando, lint 0 erros (99 avisos antigos), build ok.
- Todos os SQLs de `sql/` até o da F73 já foram rodados no Supabase (F73 em 2026-12-26).
- Fases recentes (spec de cada uma em `docs/`, com seção "Como ficou"):
  - F52 redesign completo (componentes em `src/components/ui/`).
  - F53 combate em área · F54 árvore de habilidades com pontos · F55 painel "Continuar" · F56 tema padrão "Tinta e Brasa".
  - F57 atmosfera do mapa (11 efeitos + som ambiente) · F58 luz e aura · F59 efeitos de ação (projétil, explosão…) · F60 extensões da mesa e imagens animadas. Tudo em `docs/FASE57_EFEITOS_DO_MAPA.md`.
  - F61 acabamento dos efeitos: editor de habilidade lista efeitos das extensões instaladas, alças para arrastar efeito e luz no mapa, extensão publicável na Comunidade. Em `docs/FASE61_ACABAMENTO_DOS_EFEITOS.md`.
  - F62 sobras: extensão instalada/removida por RPC no servidor, publicar extensão direto do modal, Escudo e Baú no padrão do redesign, busca global (Ctrl+K). Em `docs/FASE62_SOBRAS.md`.
- F63–F66 PUBLICADAS (2026-11-19, `9d20e2e`). O dono reabriu em 2026-11-13 quatro itens que eram "não fazer". Os SQLs `fase63`, `fase64` e `fase65` já foram rodados e testados por papel.
  - F63 paredes e linha de visão (`docs/FASE63_PAREDES_E_VISAO.md`).
  - F64 cinemáticas (`docs/FASE64_CINEMATICAS.md`).
  - F65 chamada de voz e vídeo (`docs/FASE65_VOZ_E_VIDEO.md`). Só o dono confere a autorização do canal privado e a chamada em redes diferentes (login real, duas pessoas).
  - F66 multi-idioma, o site inteiro em pt, en e es (`docs/FASE66_MULTI_IDIOMA.md`). 3456 textos, todos traduzidos, e o teste de cobertura exige tradução completa. Texto novo de interface entra em `t()` com tradução em `src/i18n/{en,es}/<area>.js`; `npm run i18n -- --faltando --sem-gravar` mostra o que falta.
- F67 PUBLICADA (2026-11-19, `fd7c86f`, `docs/FASE67_BUSCA_ESCUDO_TURN.md`): busca do Ctrl+K dentro das mesas (fichas, itens, baú, verbetes; SQL `fase67_busca_no_conteudo.sql` rodado e testado por papel), Relógios e Overlay do Escudo no padrão, e TURN da Cloudflare por Edge Function (`supabase/functions/turn-credenciais/index.js`, que o dono publica pelo painel).
- F69 PUBLICADA (2026-12-11, `bcc597a`): itens de código do lançamento — página inicial nova, termos e privacidade, "esqueci minha senha" + `/nova-senha`, "como conheceu" no cadastro, contato por `VITE_DISCORD_URL`/`VITE_CONTATO_EMAIL`, prévia de link (`public/og.png` + tags com `%VITE_SITE_URL%`, padrão em `vite.config.js`), `sql/painel_lancamento.sql` (só leitura; em 11/12 deu tudo zero). Detalhes em `docs/FASE69_LANCAMENTO.md`.
- F70 PUBLICADA (2026-12-11; `docs/FASE70_MESA_DO_GRUPO.md`), inspirada no Syncord: chamada com "Modo mesa" (mestre na cabeceira, que vem de `membros_mesa` e não da presença; faixa no celular; escolha em `dp-chamada-modo`), "Tela" (compartilhar tela pelo mesmo transmissor de vídeo, sem som), clicar no quadro amplia; rolagens dentro do chat (`hooks/useRolagensMesa.js`, `linhaDoTempo` em `lib/chatMesa.js`); "Instalar o app" (`lib/instalarApp.js`, `ui/ComoInstalar.jsx`, no menu e na pergunta "Funciona no celular?"). Conferido no navegador com servidor de tempo real simulado (`page.routeWebSocket`). Análise de concorrência e propostas em `docs/ANALISE_CONCORRENCIA_2026-12.md`.
- F71 PUBLICADA (2026-12-11; `docs/FASE71_DISCORD_E_MODELOS.md`), propostas da análise de concorrência: rolagens no canal do Discord por webhook (`sql/fase71_discord_webhook.sql` rodado e testado por papel; envio pelo banco com `pg_net`, o link só o gestor lê; `PainelDiscord.jsx` na aba Membros); modelo "Fantasia 5e (SRD 5.1)" (`src/templates/fantasia5e.js`, sem a marca D&D, atribuição CC-BY na descrição; criação real testada); "Entrar com Discord" (só com `VITE_LOGIN_DISCORD=1`); importar personagem 5e do Foundry pelo "Importar ficha" (`lib/importarFoundry.js`). Guias para o dono: `docs/PLAY_STORE.md`, `docs/DISCORD_ATIVIDADE.md`.
- F72 PUBLICADA (2026-12-25; `docs/FASE72_DESEMPENHO.md`, com números e "Como ficou"): menos consultas (a sessão aplica o evento do tempo real em vez de consultar), modo leve automático para PC fraco, canal único e privado do mapa, e tetos de segurança no banco. Os dois SQLs (`sql/fase72_*.sql`) foram aplicados e testados como membro comum.
- F73 PUBLICADA (2026-12-26; `docs/FASE73_PONTAS_SOLTAS.md`): estados no card da sessão, ficha aberta em tempo real, retrato vira a foto da ficha, "Seus arquivos" em Preferências (apaga o que está sem uso), canal da sessão privado. `sql/fase73_ligacoes.sql` aplicado e conferido em 26/12.
- F68 (2026-11-19): o responsável por uma criatura privada no combate (F53) lê os itens e os atributos dela enquanto o combate está ativo (`sql/fase68_responsavel_no_combate.sql`, rodado e testado). Detalhes no fim de `docs/FASE67_BUSCA_ESCUDO_TURN.md`.
  - O limite de uso de 5 horas do plano interrompe os executores. Rodar 2 ou 3 de cada vez e retomar pelo id com SendMessage.

## Decisões (não reabrir sem pedido do usuário)

- Arquivo do Storage só sai com ação da pessoa e depois de o banco confirmar que nada o usa (`meus_arquivos`); sem limpeza automática (F73).
- Na ficha aberta, o aviso do tempo real só manda reler; não aplicar o valor do aviso (eco atrasado, relógios diferentes) (F73).
- Sem TypeScript, sem biblioteca de UI, sem dependência nova para o que poucas linhas resolvem.
- Zero arquivo de imagem ou áudio no repositório (F37): tudo procedural (canvas, SVG, Web Audio).
- Interface em português. Cores só por token (`bg-void`, `border-border`, `text-ink`, `text-ink-dim`, `accent-*`, `harm/ok/warn/temp`). Botão de acento usa `text-sobre-acento`, nunca `text-white`.
- Fonte mínima 12 px; alvo de toque ≥ 24 px; raios `rounded-lg/xl/2xl/full`. Âmbar/cor do dado só para dado e aviso.
- Escrita sensível vai por RPC `SECURITY DEFINER` com checagem explícita de `auth.uid() IS NULL`; `anon` sem EXECUTE.
- Dado não confiável (JSON do banco, arquivo importado, payload de broadcast) sempre passa por `normalizar*` / `validarPacote`.
- SQL versionado em `sql/`, só aditivo. Apagar dado (DROP, DELETE, TRUNCATE) só com ok do usuário. SQL mostrado inteiro no chat.
- Canal Realtime de `postgres_changes` leva sufixo `useId()`. Canal de broadcast NUNCA (o `useId()` muda com o caminho da navegação e as pessoas deixam de se ouvir): tudo do mapa passa por `lib/canalMapa.js`, tópico privado `mapa:<mesa>`.
- Evento do tempo real traz a linha: mesclar na memória, não consultar de novo. Consulta completa só ao reconectar ou para id desconhecido (F72).
- Efeitos visuais: `auto` é o padrão; o código lê `efeitos` já resolvido de `usePreferencias()`, nunca `preferencias.efeitos`. No CSS, `data-leve` no `<html>`.
- Política de RLS usa `(SELECT auth.uid())` e `x IN (SELECT mesas_que_dirijo())`, nunca `auth.uid()` solto nem `sou_gestor(x)` por linha.
- Todo upload passa por `lib/enviarArquivo.js` (cache de 1 ano, mensagem de cota).
- Fórmulas: gramática é contrato, parser próprio, nunca `eval`. Ordem dos bônus (F18): base → somas → percentuais aditivos → multiplicar → definir.
- Máximos de pool e slots são derivados da fórmula, nunca gravados. Nível total = soma das classes.
- Ids de `src/lib/efeitosVocabulario.js` entram em JSON gravado: só acrescentar, nunca renomear ou remover.
- Luz do mapa: máscara estática, só o brilho treme. Desde a F63 há paredes: a luz é recortada por elas e a linha de visão do jogador é só visual (como a névoa de guerra).
- Texto de interface: escrito em português DENTRO de `t()` (F66); o português é a chave, sem tradução cai no português, e trocar de idioma recarrega a página.
- Chamada de voz (F65): canal PRIVADO do Realtime `chamada:<mesa>` com política em `realtime.messages`; sem TURN (só STUN público), ajustável por `VITE_ICE_SERVERS`.
- Preferência de movimento reduzido e de partículas é respeitada em todo efeito (`usePreferencias`, `particulasLigadas`).
- Commit e push só quando o usuário pedir.

## Mapa do código (só o central)

- `src/App.jsx` — rotas (páginas carregadas sob demanda).
- `src/pages/` — `DashboardPage`, `MesaPage`, `FichaPage`, `SessaoPage` (sessão ao vivo e combate), `MapaPage` (mesa virtual), `ComunidadePage`, `ConvitePage`, `OverlayPage`, `AuthPage`.
- `src/lib/supabase.js` — cliente. `src/context/` — `AuthContext`, `PreferenciasContext`.
- `src/theme/tokens.css` — temas e tokens de cor. `src/lib/personalizacao.js` — lista de temas. `src/theme/motion.css` — animações.
- `src/components/ui/` — `Botao`, `Modal`, `Icone`, `Abas`, `Toast`, `Confirmar`, `EstadoVazio`… (usar estes, não recriar).
- Motores puros (cada um com `.test.js` ao lado):
  - `modifierEngine.js` — bônus e valores finais da ficha. `formulaEngine.js` — fórmulas. `diceNotation.js` / `rollModifiers.js` — notação e bônus de rolagem.
  - `restEngine.js` descansos · `poolEngine.js` recursos · `progressaoEngine.js` XP e nível · `alvosCombate.js` combate em área.
  - `atmosfera.js` efeitos de cena · `luzMapa.js` luz e aura · `vfx.js` efeitos de ação · `extensoes.js` + `extensoes/catalogo.js` pacotes · `imageUtils.js` upload (animada passa sem recompressão até 3 MB).
- F72: `linhasFicha.js` (linhas cruas + evento, puro), `canalMapa.js`, `rolagemSegura.js` (normaliza rolagem recebida), `useMembrosMesa` (consulta dividida; `limparMembros(mesa)` depois de mudar membro), `useAoVoltar` (volta para a aba), `useCampoDaFicha` (campo editável que acompanha a ficha).
- Hooks centrais: `useSessaoFichas` (painel ao vivo), `useEncontro` (combate), `useRolagem`, `useMapas`, `useTokensMapa`, `useVfxMapa` (+ `enviarVfx` para página sem mapa), `useExtensoesMesa`.
- Mapa: `components/mapa/MapaVisor.jsx` (um SVG; `camadas(ctx)` dentro, `sobreposicao(ctx)` por cima), `CapturaMapa` (gestos), `CamadaTokens`, `Nevoa`, `CamadaLuz`, `CamadaAtmosfera`, `CamadaVfx`, `CamadaArea`, `AlcasAtmosfera` (arrastar efeito e luz), `PainelAtmosfera`, `ModalExtensoes`, `BarraVfx`.
- Comunidade: `lib/comunidade.js` (`TIPOS_PUBLICACAO`, `validarPublicacao`), `pages/ComunidadePage.jsx`; extensão vai para a mesa por `instalarNaMesa` (em `hooks/useExtensoesMesa.js`). Instalar e remover extensão é sempre pelas RPCs `instalar_extensao` / `remover_extensao` (travam a linha da mesa); `definir_extensoes` ficou no banco sem uso.
- Busca global: `lib/paleta.js` (itens, filtro, `abrirBusca`) e `components/ui/PaletaComandos.jsx`, montado uma vez no `App.jsx`. Rótulo dos recentes: `rotuloDe` em `lib/recentes.js`.
- Combate: `components/sessao/CombatePanel.jsx`, `AcoesCombate.jsx`, `ModalAplicarResultado.jsx`.
- Editor de sistema: `components/sistema/` (`RacasClassesEditor.jsx` tem o formulário de efeitos e o "Efeito visual no mapa").
- Som: `src/lib/diceSounds.js` (`getAudioContext` compartilhado), `src/audio/actionSynth.js` (13 presets), `src/audio/somAmbiente.js` (7 laços).

## Ferramentas e atalhos

- `npm run dev` · `npm run build` · `npm run lint` · `npm test` (Vitest). CI em `.github/workflows/ci.yml`: lint → build → test.
- SQL direto no Supabase: `psql` com `SUPABASE_DB_URL` de `.env.local`. Nunca imprimir o valor; nunca prefixar com `VITE_`.
- Teste de permissão sem sujar o banco: transação desfeita com `SET LOCAL ROLE authenticated` + `set_config('request.jwt.claims', …)`.
- Teste de tela sem login real: Chrome headless na porta 9222 + Playwright; sessão falsa no localStorage (`sb-<ref>-auth-token`) e `page.route('**/rest/v1/**')` devolvendo os dados; escritas ficam em `page.__escritas`.
- Capturas de tela só dentro de `../.playwright-mcp/`.
- Teste da chamada sem login: `page.routeWebSocket(/realtime\/v1\/websocket/)` respondendo `phx_join`, `presence_state`/`presence_diff` (protocolo 2.0.0 = arrays `[join_ref, ref, topic, event, payload]`). As chaves de presença e o `usuarioId` precisam ser UUID, senão `participantesDaPresenca` descarta. Chrome com `--use-fake-device-for-media-stream --auto-select-desktop-capture-source="Entire screen"` libera câmera e tela.
- Contas de teste: `../contas-de-teste.local.md` (fora do repositório; nunca commitar nem colar senha no chat).
- Spec original: `../PROJETO_RPG_FICHA.md`. Concorrência: `docs/ANALISE_CONCORRENCIA_2026-09.md`, `docs/ROADMAP_PARIDADE_LICH.md`. Segurança: `docs/SEGURANCA_AUDITORIA_2026-09.md`.
- Pesquisa já feita: LICH RPG (lichrpg.com.br) cobra R$ 11,90 por jogador; as lacunas que ele expunha (alvo em área, barras afetadas, NPC com responsável, árvore com pontos) viraram F53–F54. Fonte: reel do @lichrpg + site, 2026-11-07.
- Lançamento: plano em `docs/PLANO_LANCAMENTO.md` (2026-12-06), com análise nova do LICH, bloqueadores, campanha e metas. Supabase sem SMTP próprio só manda e-mail para a equipe do projeto. `dadoepena.com.br` estava livre em 06/12.

## Pendências (em ordem)

0. LANÇAMENTO: seguir `docs/PLANO_LANCAMENTO.md`, seção 3. Os itens de código já foram feitos na F69. Faltam os do dono: domínio, SMTP próprio (depois, pôr o nome do provedor na `PrivacidadePage`), `VITE_DISCORD_URL` e `VITE_CONTATO_EMAIL` no Render, convidado anônimo, beta fechado com login real. Revisar os textos de termos e privacidade (não são parecer jurídico). Data sugerida: 11/01/2027.
0b. Dono: ligar o login com Discord (passos no fim de `docs/FASE71_DISCORD_E_MODELOS.md`); Play Store quando houver domínio (`docs/PLAY_STORE.md`; teste fechado de 14 dias com 12 testadores precisa começar até ~25/12 para sair no lançamento); decidir modelos de Ordem Paranormal e Tormenta20 na revisão jurídica. Testar com contas reais: tela e modo mesa (F70), webhook num canal de verdade, importar um ator real do Foundry.
1. Usuário: testar F57–F60 com contas reais em dois navegadores — atmosfera e som chegando ao jogador, ferramenta Efeito (tecla E), "Efeito visual" no combate, "Efeito visual no mapa" na habilidade.
2. Usuário: teste clicado do combate em área (F53) com login real.
3. Usuário: ligar "Allow anonymous sign-ins" no Supabase (convidado da F47).
4. Painel do Render: a CSP já está no ar, mas o `Permissions-Policy` atual BLOQUEIA câmera e microfone, e sem microfone ninguém entra na chamada (conferido em 25/12). Trocar pelo texto de `docs/SEGURANCA_AUDITORIA_2026-09.md` e pôr o cache de `/assets/*`. No Supabase: e-mail e captcha.
5. Usuário: testar a F61 com login real — escolher efeito de extensão numa habilidade (Sistema → habilidade → "Efeito visual no mapa"), arrastar alça no mapa, publicar e levar uma extensão pela Comunidade. E a F62: Ctrl+K, aba Escudo, Baú, instalar/remover extensão e "Publicar na Comunidade" no modal.
6. Usuário: testar F63–F66 com login real — chamada entre duas pessoas em redes diferentes (sem TURN), não membro barrado no canal da chamada, cinemática chegando ao vivo ao jogador, site em inglês e espanhol com dados reais.
7. Usuário: publicar o TURN (passos em `docs/FASE67_BUSCA_ESCUDO_TURN.md`, seção "O que o dono faz") e testar a chamada pelo 4G.
8. Registrado como NÃO fazer (só reabrir se o usuário pedir): mesa paga/marketplace. IA: adiada pelo dono em 2026-11-13 (cobra por uso e precisa de chave de API que só ele cria).

## Armadilhas

- Lint, testes, build, Chrome e Postgres ao mesmo tempo esgotam a memória (node cai com `OnFatalError`): fechar o navegador de teste antes e usar `--maxWorkers=2`.
- Copiar `config_layout` campo por campo esconde recurso novo: passar inteiro (`pacoteDoSistema`).
- Gatilho BEFORE que mede `pg_column_size(NEW)` regrava as colunas grandes a cada UPDATE (55 KB para mudar a vida). Medir `ROW(NEW.*)`.
- DELETE no tempo real só traz o `id` e não aceita filtro: linha filha apagada avisa por `fichas.updated_at`.
- O eco da própria gravação pode chegar depois da gravação seguinte: mesclar volta o estado (perdia traço de névoa).
- `FichaPage` não remonta mais ao salvar: estado local que copia a ficha precisa acompanhar o valor novo (`useCampoDaFicha`).
- Servidor falso nos testes de tela: filtrar por `eq`/`in`, senão a ficha abre numa tela de erro e a medição não vale.

- RLS: subconsulta numa política (`ficha_id IN (SELECT id FROM fichas …)`) também passa pela RLS de `fichas`. Não concluir "vaza" só lendo o texto da política: testar antes e depois em transação desfeita. Em teste, VIEW temporária precisa de `WITH (security_invoker = true)`, senão ignora a RLS.

- i18n: ao renomear uma variável local `t` (para não esconder o `t()` importado), trocar TODAS as referências. `t.x` no `t` importado não dá erro de lint e quebrou a luz dos tokens em `luzMapa.js`.

- Supabase pausa por inatividade: `psql` responde "tenant/user not found" e o DNS some. Solução: "Restore project" no painel.
- Remover linha com Edit cujo trecho começa em `\n` pode grudar duas linhas (quebrou o `App.jsx`). Rodar o build depois de tirar qualquer página de teste temporária.
- `INSERT … RETURNING` não funciona como subconsulta: usar CTE (`WITH x AS (INSERT … RETURNING id) SELECT … FROM x`).
- Função com `RETURNS TABLE(mesa_id, …)` + `ON CONFLICT (mesa_id, …)` dá "column reference is ambiguous".
- Política de `mesas` consultando `membros_mesa` (ou o contrário) entra em recursão: usar as funções `minhas_mesas()` / `sou_gestor()`.
- `canal.send()` sem assinar o canal funciona, mas com aviso de descontinuação: usar `canal.httpSend()`.
- O balde de imagens é `fichas-imagens`. Existe nome parecido (`ficha-imagens`); não apagar nada por semelhança.
- Chrome headless não toca áudio: som só se confere à mão.
- `gh run watch` pode ficar preso depois de o CI terminar; conferir com `gh run view`.
- Agente que morre por limite de uso não grava nada: retomar pelo id com SendMessage, não recriar.
- Rótulo de filtro da Comunidade era `nome + "s"` e gerou "Extensãos": tipo com plural irregular leva plural explícito.
- Tela alterada depois da verificação no navegador precisa ser reconferida (a F61 mudou o formulário de publicar após a revisão).
- Ao apagar função de uma lib, procurar o uso também nos testes de aceitação (`src/lib/fase*.acceptance.test.js`): a F62 quebrou o da F57.
- Prop criada num componente e não repassada por quem o monta passa em lint e testes; só a tela mostra (formulário de publicar da F62).
- `EstadoVazio` é alto (arte + respiro): dentro de cartão pequeno, usar uma linha de texto.
- Efeito de partícula com borda dura parece confete: fogo e neblina usam gradiente radial macio (`CamadaAtmosfera`).
