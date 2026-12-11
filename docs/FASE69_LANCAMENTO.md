# Fase 69 — Itens de código do lançamento

Pedida pelo dono em 2026-12-06 ("implemente os itens"). Origem: `docs/PLANO_LANCAMENTO.md`, seção 3. As decisões abaixo estão fechadas.

## Regras gerais

- Valem as regras do `NOTAS.md`, de `docs/FASE52_REDESIGN.md` (tokens de cor, componentes de `src/components/ui/`, fonte mínima de 12 px, alvo de toque de pelo menos 24 px, foco visível, movimento reduzido respeitado) e as de texto de `docs/FASE66_MULTI_IDIOMA.md`.
- Todo texto de interface entra em `t()` ou `tx()`.
- Executores em paralelo NÃO editam os dicionários (`src/i18n/en/*`, `src/i18n/es/*`, `fontes.json`). A tradução é uma etapa final. Até lá, o teste "tudo traduzido" vai falhar só com os textos novos, e isso é esperado.
- Nenhuma dependência nova. Nenhum recurso externo novo: a CSP só permite os domínios atuais (Supabase, YouTube, fontes do Google e Turnstile).
- Nenhum arquivo de imagem novo, exceto `public/og.png` (decisão do dono, exceção igual aos ícones do PWA).
- Não citar o nome de nenhum concorrente.
- Nenhuma promessa que o código não cumpre.

## Já feito pela sessão principal (não refazer)

- `src/lib/contato.js` (com teste): `CONTATO = { discord, email, link }`, lido de `VITE_DISCORD_URL` e `VITE_CONTATO_EMAIL`. Cada campo é `null` quando não está configurado, e aí o link correspondente NÃO aparece.
- `src/App.jsx` ganhou rotas públicas (abrem com ou sem login), carregadas sob demanda:
  - `/termos` → `src/pages/TermosPage.jsx`;
  - `/privacidade` → `src/pages/PrivacidadePage.jsx`;
  - `/nova-senha` → `src/pages/NovaSenhaPage.jsx`.
  - `/teste-dados` agora só existe no ambiente de desenvolvimento.
- `vite.config.js` define `VITE_SITE_URL` (padrão `https://rpgcustomizado.onrender.com`), usada no `index.html` como `%VITE_SITE_URL%`.

## A — Página inicial (`/`, `src/pages/AuthPage.jsx`)

Hoje é só o cartão de entrar e criar conta. Passa a ser a página de apresentação, com o mesmo cartão dentro.

- **Comportamento que fica igual:**
  - a rota `/` continua dentro de `PublicRoute` (quem já entrou vai para o painel);
  - o cartão com as abas "Entrar" e "Criar conta" continua, usando `LoginForm` e `RegisterForm`;
  - o seletor de idioma e o link para a Comunidade sem conta continuam.
- **Estrutura**, nesta ordem:
  1. **Topo**: `Marca` pequena à esquerda; à direita, o seletor de idioma e o botão "Entrar", que leva ao cartão na aba Entrar.
  2. **Destaque**: em tela larga, texto à esquerda e o cartão à direita; no celular, o texto vem antes do cartão.
     - Título (h1): "Sua mesa inteira, de graça, com as regras do seu sistema."
     - Subtítulo: "Fichas que calculam sozinhas, mapa com paredes e luz, chamada de voz e vídeo e sessão ao vivo. O jogador entra pelo link, sem criar conta."
     - Botões: "Criar conta grátis" (primário; leva ao cartão na aba Criar conta e foca o primeiro campo) e "Experimentar sem conta" (vai para `/comunidade`).
     - Linha pequena: "Sem plano pago, sem limite de mesas, fichas, perícias ou habilidades."
  3. **"Tudo o que a mesa precisa"**: grade com 6 blocos, cada um com `Icone`, título e uma frase.
     - "Ficha com as regras do seu sistema": "Monte atributos, perícias, fórmulas, raças, classes e XP sem programar, ou comece de um modelo pronto."
     - "Mesa virtual de verdade": "Mapa com paredes, linha de visão, luz de tocha, névoa de guerra e efeitos de magia."
     - "Sessão ao vivo e combate": "Iniciativa, alvo em área, barras no token e dados 3D que todo mundo vê rolar."
     - "Voz e vídeo na própria mesa": "Chamada de até 8 pessoas sem sair do site."
     - "Clima de campanha": "Trilha do YouTube tocando para todos, cinemáticas e efeitos de cena."
     - "Campanha organizada": "Enciclopédia com revelação aos poucos, agenda, baú do grupo, bestiário e gerador de NPC."
  4. **"Como funciona"**, em 3 passos numerados:
     1. "Crie a mesa e escolha um sistema pronto ou monte o seu."
     2. "Mande o link do convite para os jogadores."
     3. "Joguem: ficha, mapa, dados e chamada no mesmo lugar."
  5. **"Perguntas frequentes"**, com `<details>`/`<summary>` nativos:
     - "É grátis mesmo?": "Sim. Não há plano pago nem limite de mesas, fichas, perícias ou habilidades."
     - "Os jogadores precisam criar conta?": "Não. Eles entram pelo link de convite como convidados. Quem quiser guardar as próprias fichas cria uma conta grátis depois."
     - "Meu sistema funciona aqui?": "Funciona com sistemas de qualquer tipo: você define atributos, perícias, fórmulas, rolagens, raças e classes. Há modelos prontos para começar, e na Comunidade os mestres compartilham sistemas."
     - "Funciona no celular?": "Sim, no navegador, e dá para instalar como aplicativo na tela inicial."
     - "Preciso instalar alguma coisa?": "Não. Tudo roda no navegador."
     - "Em quais idiomas?": "Português, inglês e espanhol."
     - "O que vocês fazem com os meus dados?": "O necessário para o site funcionar, mais estatísticas de uso que não identificam ninguém. Leia a Política de Privacidade." ("Política de Privacidade" é link para `/privacidade`.)
  6. **Rodapé**:
     - links "Termos de uso" (`/termos`), "Privacidade" (`/privacidade`) e "Comunidade" (`/comunidade`);
     - "Discord" e "Contato" (mailto), cada um só se o campo existir em `CONTATO`;
     - "© Dado & Pena" (usar `NOME_SITE` de `src/lib/marca.js`).
- **Visual**:
  - só tokens; os brilhos `purple-*` do fundo atual podem ficar (o `purple` é mapeado para o acento do tema);
  - sem imagem; se quiser algum ornamento, que seja procedural (SVG ou CSS);
  - animação de entrada só se respeitar o movimento reduzido;
  - h1 único na página, h2 em cada seção.
- **Arquivos**: `AuthPage.jsx`. Se ficar grande, partes em `src/components/inicio/`. O rodapé vira `src/components/inicio/RodapeSite.jsx`, porque a parte B também o usa.

## B — Termos de uso e Política de Privacidade

Arquivos: `src/pages/TermosPage.jsx` e `src/pages/PrivacidadePage.jsx`, com moldura comum em `src/components/inicio/PaginaLegal.jsx`.
- A moldura tem: topo com `Marca` (link para `/`) e botão "Voltar"; título; "Última atualização: 6 de dezembro de 2026"; seções com h2; e o `RodapeSite` da parte A.
- O executor B cria a moldura usando o `RodapeSite` que a parte A cria. Se o rodapé ainda não existir quando B for montar, B importa de `../components/inicio/RodapeSite` assim mesmo: o build final resolve.
- Linguagem simples, em português do Brasil, frases curtas. O texto não é cópia de modelo da internet.
- Fecho obrigatório nas duas páginas, como último parágrafo: "Dúvidas sobre este documento: fale com a gente pelo contato no rodapé."
  - Quando `CONTATO.email` existir, mostrar também o e-mail.
  - Se não houver nenhum contato configurado, mostrar "Canal de contato em configuração." (o dono vai configurar antes de lançar).

**Fatos para a Política de Privacidade** (usar só estes; não inventar):
- Quem cuida dos dados: o Dado & Pena, projeto independente mantido por uma pessoa (sem nome; o dono decide depois se põe).
- Dados coletados:
  - **Conta**: e-mail e senha. A senha fica guardada cifrada pelo provedor de login; nós não vemos.
  - **Perfil**: nome de usuário e avatar, se a pessoa preencher.
  - **Convidado**: uma conta anônima e o nome escolhido para a mesa.
  - **Conteúdo criado**: mesas, fichas, sistemas, mapas, imagens enviadas, mensagens do chat da mesa, rolagens, anotações, verbetes, agenda.
  - **Comunidade**: o que a pessoa publica fica público para qualquer visitante; denúncias enviadas.
  - **"Como conheceu o Dado & Pena?"**, resposta opcional no cadastro, usada só para estatística.
  - **Chamada de voz e vídeo**: o áudio e o vídeo vão direto entre os participantes e não são gravados. Quando a rede exige, passam cifrados por um servidor de retransmissão da Cloudflare, que não guarda o conteúdo.
  - **No navegador** (armazenamento local): sessão de login, preferências, idioma, mesas recentes. Não usamos cookies de publicidade nem de rastreamento.
- Para que usamos: fazer o site funcionar (conta, mesas, sessão ao vivo), segurança e prevenção de abuso (verificação anti-robô, denúncias) e estatística de uso agregada.
- Bases legais (LGPD): execução do contrato (os termos de uso) para a conta e o conteúdo; legítimo interesse para segurança e prevenção de abuso; consentimento para a pergunta opcional do cadastro.
- **Com quem compartilhamos** (operadores):
  - Supabase: banco de dados, login, arquivos e tempo real; servidores nos Estados Unidos.
  - Render: hospedagem do site; Estados Unidos.
  - Cloudflare: verificação anti-robô (Turnstile), quando ligada, e retransmissão da chamada.
  - Google Fonts: o navegador baixa as fontes do Google, que recebe o endereço IP.
  - YouTube: só quando a mesa toca uma trilha; o vídeo é incorporado do YouTube.
  - Não vendemos dados. Não há anúncios.
- **Transferência internacional**: os dados ficam em servidores nos Estados Unidos, com provedores que adotam medidas de segurança (cifragem em trânsito, controle de acesso).
- Segurança: conexão cifrada (HTTPS), regras de acesso no banco (cada pessoa só lê o que pode ver) e senhas nunca guardadas em texto.
- Por quanto tempo: enquanto a conta existir. Depois de um pedido de exclusão, apagamos em até 15 dias, salvo o que a lei obrigue a guardar. O conteúdo publicado na Comunidade pode ser removido junto, a pedido.
- Direitos (LGPD, art. 18): confirmar se tratamos seus dados, acessar, corrigir, pedir anonimização ou exclusão, portabilidade, saber com quem compartilhamos e revogar consentimento.
  - Como pedir: pelo contato no rodapé. Resposta em até 15 dias.
  - A pessoa também pode reclamar na ANPD (Autoridade Nacional de Proteção de Dados).
- **Menores de idade**: o site não é para menores de 13 anos. Entre 13 e 17 anos, só com autorização e acompanhamento dos pais ou responsáveis.
- Mudanças: avisamos no site quando a política mudar de forma importante; a data no topo mostra a versão.

**Fatos para os Termos de uso:**
- O que é: site gratuito de fichas de RPG e mesa virtual. Usar o site é aceitar os termos.
- Conta: a pessoa cuida da própria senha. Idade mínima e autorização dos responsáveis iguais às da Política.
- **Conteúdo do usuário**:
  - é da pessoa;
  - ela nos dá permissão só para guardar, mostrar e transmitir esse conteúdo dentro do site, para quem ela escolheu (a mesa, ou todos, se publicar na Comunidade);
  - ela garante que tem direito sobre o que envia;
  - não enviar texto de livro, arte ou logotipo de terceiros sem autorização.
- **Uso proibido**:
  - conteúdo ilegal, assédio, discurso de ódio, conteúdo sexual envolvendo menores, ou dados pessoais de outras pessoas sem permissão;
  - spam;
  - tentar invadir, sobrecarregar ou burlar a segurança do site;
  - automatizar contas.
- Moderação: podemos remover conteúdo denunciado ou que viole os termos, e suspender contas em casos graves ou repetidos.
- Serviço: oferecido "no estado em que está", grátis, e pode mudar, ter falhas ou ficar fora do ar. Recomendamos guardar cópia do que for importante: o site permite baixar a mesa e imprimir fichas.
- Responsabilidade: na medida em que a lei permite, não respondemos por perda de dados ou danos indiretos. Nada aqui limita os direitos do consumidor previstos em lei.
- Encerramento: a pessoa pode pedir a exclusão da conta a qualquer momento pelo contato.
- Lei e foro: lei brasileira; foro do domicílio do consumidor.
- Mudanças nos termos: avisamos no site; continuar usando depois do aviso é aceitar.

## C — Conta: esqueci a senha, cadastro e reportar problema

**Esqueci a senha:**
- No `LoginForm`, link "Esqueci minha senha" abaixo do campo de senha. Ele troca o formulário por: campo e-mail (já preenchido com o que estava digitado), `Captcha`, botão "Enviar link" e link "Voltar para entrar".
- `AuthContext` ganha:
  - `pedirNovaSenha(email, captchaToken)`, que chama `supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/nova-senha', captchaToken? })`;
  - `trocarSenha(senha)`, que chama `supabase.auth.updateUser({ password: senha })`.
  - O padrão dos dois é o mesmo de `register` e `reenviarConfirmacao` (`captchaToken` só quando existe).
- Depois de enviar, mostrar SEMPRE a mesma mensagem, exista a conta ou não (não revela quem tem conta): "Se houver uma conta com esse e-mail, enviamos um link para criar uma senha nova. Confira a caixa de entrada e o spam."
  - Erros de limite e de captcha usam `traduzirErroAuth`.
  - O captcha é renovado depois de cada tentativa, como nos outros formulários.
- `src/pages/NovaSenhaPage.jsx` (rota já criada; NÃO fica dentro de `PublicRoute` nem de `ProtectedRoute`):
  - Enquanto `useAuth().loading`: carregando (pode reusar o padrão do `Selo` pulsando).
  - **Com sessão**: formulário "Nova senha" e "Confirmar senha", com as mesmas regras do cadastro (pelo menos 6 caracteres; as duas iguais). Botão "Salvar senha nova".
    - Sucesso: mensagem e navegar para `/dashboard`.
    - Erro: `traduzirErroAuth`, mais o código `same_password` → "A senha nova precisa ser diferente da atual."
  - **Sem sessão** (link vencido, já usado ou aberto em outro navegador): "Este link não vale mais. Peça um novo na tela de entrar." e botão para `/`.
    - Se a URL trouxer `error_description` no hash ou na query, não mostrar o texto cru; mostrar só a frase acima.
  - Visual igual ao da página inicial (Marca e cartão), com tokens.
- `src/lib/erroAuth.js`: acrescentar `same_password` e, se precisar, o código de e-mail inválido. A mensagem `user_already_exists` já fala em "peça uma senha nova" e agora isso existe.

**Cadastro (`RegisterForm`):**
- Campo opcional "Como conheceu o Dado & Pena?", um `<select>` com as opções:
  - "Prefiro não dizer" (valor vazio, padrão);
  - Instagram (`instagram`), TikTok (`tiktok`), YouTube (`youtube`), Discord (`discord`);
  - "Indicação de amigo ou mestre" (`amigo`);
  - "Busca no Google" (`busca`);
  - Outro (`outro`).
- O valor vai em `register(email, password, captchaToken, origem)`, que passa `options.data = { origem }` ao `signUp` só quando não é vazio. Assim ele fica em `auth.users.raw_user_meta_data`, sem mudar o banco.
- A lista de valores fica numa constante exportada (o painel de números usa os mesmos valores).
- Acima do botão "Criar conta", em texto pequeno: "Ao criar a conta, você concorda com os Termos de uso e a Política de Privacidade." Os dois são links, abertos na mesma aba.

**Reportar problema** (só se `CONTATO.link` existir; senão, nada aparece):
- `MenuUsuario`: item "Ajuda e contato" que abre `CONTATO.link` numa aba nova (`noopener`), com ícone existente.
- `ErrorBoundary`: abaixo de "Detalhes técnicos (para reportar)", o link "Reportar o problema".

## D — Prévia de link e números do lançamento

**Prévia de link:**
- `public/og.png`: 1200×630, até 300 KB.
  - Fundo escuro do tema padrão "Tinta e Brasa" (cores em `src/theme/tokens.css`).
  - O selo e o nome "Dado & Pena" (desenho do `Selo`, sem imagem de terceiros).
  - Frase "Sua mesa inteira, de graça, com as regras do seu sistema." e, menor, "Fichas · Mesa virtual · Sessão ao vivo".
  - Gerar uma vez com o Chrome sem janela (`--headless=new --screenshot --window-size=1200,630`) a partir de um HTML temporário na pasta de rascunho da sessão (NÃO no repositório). Não deixar script de geração no repositório.
- `index.html`:
  - `<title>`: "Dado & Pena — fichas e mesa virtual de RPG grátis".
  - `meta description`: "Fichas que calculam sozinhas, mesa virtual com mapa, chamada de voz e sessão ao vivo. Grátis para a mesa inteira, com as regras do seu sistema."
  - `og:type` website, `og:site_name`, `og:title`, `og:description`, `og:url` (`%VITE_SITE_URL%/`), `og:image` (`%VITE_SITE_URL%/og.png`) com `og:image:width`, `og:image:height` e `og:image:alt`, e `og:locale` pt_BR.
  - `twitter:card` summary_large_image.
  - `<link rel="canonical" href="%VITE_SITE_URL%/">`.
  - Conferir no `dist/index.html` depois do build que o `%VITE_SITE_URL%` foi trocado.
- `src/lib/marca.js`: `DESCRICAO` passa a ser o mesmo texto da meta description, ainda em `t()`.

**Números do lançamento:** `sql/painel_lancamento.sql`, SÓ LEITURA (apenas `SELECT`; nada de `CREATE`, `INSERT` ou `UPDATE`). Rodado toda segunda pela sessão principal, com `psql`. Mostra:
1. contas criadas por semana (últimas 10), sem contar as anônimas;
2. convidados (contas anônimas) por semana;
3. origem do cadastro (`raw_user_meta_data->>'origem'`) nos últimos 30 dias;
4. mesas criadas por semana;
5. "mesas ativas" na semana atual e nas 3 anteriores: mesa com 3 membros ou mais e com pelo menos uma rolagem naquela semana;
6. ativação: das contas criadas nos últimos 30 dias, quantas são membro de alguma mesa.

Antes de escrever, descobrir os nomes reais das tabelas e colunas em `sql/`. Testar rodando de verdade (é só leitura). Nada de e-mail nem dado pessoal na saída: só contagens.

## Fora desta fase

- Modelos prontos de Ordem Paranormal e Tormenta20 (semana 3 do plano).
- Cloudflare Web Analytics (depende de conta do dono).
- `robots.txt` e `sitemap.xml`: sem eles, o site já fica liberado para buscadores.
- "Entrar com Google".

## Como ficou

- **Página inicial** (`AuthPage.jsx`, `components/inicio/RodapeSite.jsx`): destaque com o cartão de entrar, 6 blocos de recursos, "Como funciona", 7 perguntas frequentes e rodapé. As abas do cartão são anunciadas como abas. Correção da revisão: a frase "D&D 5e (SRD) já vem pronto" era falsa (só existem 3 modelos genéricos e o bestiário SRD) e saiu.
- **Termos e privacidade** (`TermosPage`, `PrivacidadePage`, `components/inicio/PaginaLegal.jsx`): conferidos contra o código. A política cita o STUN público do Google na chamada, os cookies próprios do YouTube, o nome de usuário criado a partir do e-mail e o serviço de envio de e-mail (sem nome, porque o provedor ainda não foi escolhido).
- **Conta**:
  - "Esqueci minha senha" no `LoginForm`, com a mensagem sempre igual, captcha e foco certo;
  - `/nova-senha` (`NovaSenhaPage`): convidado e link vencido veem "Este link não vale mais";
  - `erroAuth` sem a confusão de `validation_failed`; senha com no máximo 72 caracteres;
  - labels ligados aos campos e `autoComplete`.
- **Cadastro**: "Como conheceu o Dado & Pena?" (`lib/origemCadastro.js`), gravado em `raw_user_meta_data.origem`, sem mudar o banco. Aviso com links para os Termos e a Privacidade.
- **Contato** (`lib/contato.js`): Discord e e-mail por `VITE_DISCORD_URL` e `VITE_CONTATO_EMAIL`. Aparecem no rodapé, nas páginas legais, em "Ajuda e contato" no menu e em "Reportar o problema" na tela de erro. Sem configuração, os links somem.
- **Prévia de link**: `public/og.png` (1200×630, nas cores do Tinta e Brasa) e as tags `og:*`, `twitter:card` e `canonical` com `%VITE_SITE_URL%`.
- **Números**: `sql/painel_lancamento.sql`, só leitura, no fuso de São Paulo. **Ainda não rodado**: o banco estava pausado.
- `/teste-dados` só existe em desenvolvimento.

### Como foi conferido

- 4 executores (Sonnet), depois 4 revisores (Opus) com focos diferentes: conta, texto legal e veracidade, interface, e SQL com prévia. Saíram 19 achados, todos corrigidos.
- Tradução de 145 textos novos; revisão final das versões em en e es dos textos legais.
- Navegador, com sessão falsa e o banco simulado:
  - página inicial em 360 e 1440 px, em pt, en e es;
  - cadastro com `origem`;
  - pedido de senha nova indo para `/nova-senha`;
  - os três estados da `/nova-senha`;
  - páginas legais com e sem login;
  - contatos com e sem as variáveis;
  - prévia de link;
  - `/teste-dados` fora do ar.
- 1129 testes, lint sem erro, build ok, 0 textos faltando.
- Não conferido: e-mail de verdade (depende do SMTP), o painel SQL no banco real e o login real.
