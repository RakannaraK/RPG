# Atividade do Discord: o que exige

Proposta 7 de `docs/ANALISE_CONCORRENCIA_2026-12.md`. A "Atividade" é o site aberto dentro de uma call do Discord: todos da call veem a mesa sem sair do Discord. É o maior trunfo do ERPG.

**Recomendação: fazer depois do lançamento**, quando houver mesas usando o site. O motivo está no esforço abaixo.

## O que o dono precisa fazer

1. No portal de desenvolvedor do Discord (discord.com/developers), usar o mesmo app do "Entrar com Discord" e ligar **Activities**.
2. Cadastrar os **URL Mappings**. Dentro do Discord, o site só fala com endereços cadastrados ali. Entram o domínio do site e o endereço do Supabase.
3. Para aparecer para qualquer servidor, e não só para os testadores, o app passa pela **verificação do Discord**. Ela é exigida quando o app passa de cerca de 75 servidores.

## O que muda no código

- **Dependência nova**: o SDK oficial `@discord/embedded-app-sdk`.
- **Login dentro do Discord**: não dá para usar o login normal (abre outra janela).
  - O SDK entrega um código.
  - Uma Edge Function nova troca esse código pelo usuário do Discord, com a chave secreta do app, e cria a sessão do Supabase para ele.
  - É a parte mais delicada, porque envolve segurança.
- **Rede**: todas as chamadas do site passam pelo "proxy" do Discord. Supabase, tempo real e arquivos precisam funcionar por ele.
  - A chamada de voz e vídeo do site não faz sentido dentro de uma call: fica desligada no modo Atividade.
  - Música do YouTube pode não tocar.
- **Tela**: a Atividade abre num painel menor. A mesa, o mapa e a ficha precisam de um modo compacto.

## Esforço

Duas fases grandes:

1. Login e rede funcionando dentro do Discord.
2. Modo compacto e testes com um grupo real.

Antes disso, a proposta 1 (rolagens no canal) e a 3 (entrar com Discord), que já estão feitas, levam o site para o Discord com custo muito menor.
