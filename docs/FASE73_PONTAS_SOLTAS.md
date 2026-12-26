# Fase 73 — Pontas soltas (2026-12-26)

Ligações que o site prometia e o código não entregava, mais o que a F72 deixou em aberto.

SQL: `sql/fase73_ligacoes.sql`. Rodar **antes** de publicar o site novo: sem ele, a lista de quem está na sessão não conecta.

## O que mudou

| Antes | Agora | Onde |
|---|---|---|
| Estados do sistema (Fome, Sanidade…) não apareciam nem contavam no card da sessão | Aparecem, com aviso e efeito da faixa | `pacoteDoSistema` em `src/hooks/useSessaoFichas.js` |
| Um efeito numérico sem alvo ("vida máxima −3") num estado derrubava o cálculo da ficha e do card | Calcula normalmente | `agregarDefesas` em `src/lib/modifierEngine.js` |
| Ficha aberta não via o dano dado na sessão; salvar a vida gravava por cima | Atualiza em menos de 1 s, sem perder o que está sendo digitado | `useFicha` |
| Enviar um "Retrato" na galeria não mudava a foto da ficha em lugar nenhum | O retrato mais novo vira a foto (cabeçalho, cards, painel, bestiário, tokens). Apagou, volta o anterior | gatilhos `retrato_entrou` e `retrato_saiu` |
| Excluir uma imagem da galeria apagava o arquivo mesmo quando uma cópia da ficha ou publicação usava o mesmo | O banco confere antes: só apaga se nada mais usa | `apagarSeSolto`, `meus_arquivos(caminho)` |
| Arquivos esquecidos contavam na cota sem jeito de tirar | Preferências → Geral → "Seus arquivos" mostra o uso e apaga os sem uso, com confirmação | `MeusArquivos.jsx`, `meus_arquivos()` |
| Lista de quem está na sessão num canal aberto a qualquer um com o id | Canal privado, só para membro da mesa | `usePresencaSessao`, `posso_entrar_na_chamada` |
| Visitante da Comunidade fazia uma consulta que o banco sempre recusava | Não faz mais | `useComunidade` |
| Trocar de tema duas vezes seguidas deixava erro no console | Sem erro | `PreferenciasContext` |

## Decisões

- **O aviso do tempo real na ficha só diz "olhe de novo".** A tela compara com o que mostra e, se for diferente, relê do banco. O
  eco atrasado do próprio clique não devolve um valor velho, e o que já foi relido não custa outra consulta. Não usa a data da
  linha: cada navegador grava com o próprio relógio.
- **Nada é apagado sozinho em segundo plano.** Um arquivo conta como "em uso" se o caminho aparece em qualquer coluna de qualquer
  tabela (menos `rolagens`), inclusive nas criadas depois. Na dúvida (nome com acento, enviado hoje), fica.
- `meus_arquivos` lê o banco inteiro a cada chamada, uma por vez no site todo (0,2 s hoje). Se um dia passar dos 8 s do Supabase, a
  tela avisa e nada é apagado; aí vale uma tabela de referências.

## Auditoria de ligações quebradas

Feita por varredura do código e do banco, não por leitura de tela em tela. Conferido, sem mais achados: 477 colunas x uso no site,
funções do banco x chamadas, 70 opções dos editores de sistema x quem as lê, propriedades dos componentes, avisos enviados x
ouvidos, tabelas ouvidas x tabelas que o Supabase transmite. Sobra código morto sem efeito para quem usa (`FichaView.jsx` e umas
20 funções exportadas), que não foi apagado.

## Testado

- SQL em cópia local, duas vezes seguidas: 18 casos (canal por papel, retrato, arquivo usado em ficha privada de outra mesa, publicação,
  cinemática, som, item, miniatura de cena, arquivo de outra pessoa). Ensaio no banco real com tudo desfeito no fim.
- Navegador com servidor falso: dano aparece, texto em edição fica, eco velho não volta, aviso vazio relê, retrato aparece, limpeza só
  depois de confirmar, canal da sessão privado.

## O que fica em aberto

- Não testado com login real: dois computadores na mesma ficha e canal da sessão no Realtime de verdade.
- Na ficha aberta, só a linha da ficha é ao vivo (vida, nível, dinheiro, foto…). Itens, pools, trilhas e estados mudados por outra pessoa
  aparecem ao voltar para a aba ou recarregar.
- O Realtime ainda aceita canais públicos de quem tem a chave pública (F72).
- Limpeza de rolagens antigas (apaga dados): decisão do dono.
