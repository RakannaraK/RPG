import PaginaLegal, { Secao, P, Lista } from '../components/inicio/PaginaLegal'
import { t } from '../i18n'

export default function PrivacidadePage() {
  return (
    <PaginaLegal titulo={t('Política de Privacidade')}>
      <Secao titulo={t('Quem cuida dos seus dados')}>
        <P>{t('O Dado & Pena é um projeto independente, mantido por uma pessoa. É ele quem decide como os dados são tratados.')}</P>
      </Secao>
      <Secao titulo={t('Quais dados coletamos')}>
        <Lista>
          <li>{t('Conta: e-mail e senha. A senha fica cifrada no provedor de login. Nós não a vemos.')}</li>
          <li>{t('Perfil: nome de usuário (no começo, a parte do seu e-mail antes do @; você pode trocar) e avatar, se você enviar.')}</li>
          <li>{t('Convidado: uma conta anônima e o nome que você escolhe para a mesa.')}</li>
          <li>{t('Conteúdo que você cria: mesas, fichas, sistemas, mapas, imagens enviadas, mensagens do chat da mesa, rolagens, anotações, verbetes e agenda.')}</li>
          <li>{t('Comunidade: o que você publica fica público para qualquer visitante. Também guardamos as denúncias enviadas.')}</li>
          <li>{t('Pergunta "Como conheceu o Dado & Pena?": resposta opcional no cadastro, usada só para estatística.')}</li>
          <li>{t('Chamada de voz e vídeo: o áudio e o vídeo vão direto entre os participantes e não são gravados. Quando a rede exige e o serviço está configurado, passam cifrados por um servidor de retransmissão da Cloudflare, que não guarda o conteúdo.')}</li>
          <li>{t('No seu navegador (armazenamento local): sessão de login, preferências, idioma, mesas recentes e o que você já viu no chat e nos avisos da mesa. Nós não usamos cookies de publicidade nem de rastreamento; o YouTube, quando a trilha toca, pode usar os dele.')}</li>
        </Lista>
      </Secao>
      <Secao titulo={t('Para que usamos')}>
        <Lista>
          <li>{t('Fazer o site funcionar: conta, mesas e sessão ao vivo.')}</li>
          <li>{t('Segurança e prevenção de abuso, com verificação anti-robô e denúncias.')}</li>
          <li>{t('Estatística de uso, somando todos os usuários.')}</li>
        </Lista>
      </Secao>
      <Secao titulo={t('Base legal (LGPD)')}>
        <Lista>
          <li>{t('Execução do contrato, que são os termos de uso: para a conta e o seu conteúdo.')}</li>
          <li>{t('Legítimo interesse: para segurança e prevenção de abuso.')}</li>
          <li>{t('Consentimento: para a pergunta opcional do cadastro.')}</li>
        </Lista>
      </Secao>
      <Secao titulo={t('Com quem compartilhamos')}>
        <Lista>
          <li>{t('Supabase: banco de dados, login, arquivos e tempo real. Servidores nos Estados Unidos.')}</li>
          <li>{t('Render: hospedagem do site. Estados Unidos.')}</li>
          <li>{t('Cloudflare: verificação anti-robô (Turnstile), quando ligada, e retransmissão da chamada, quando configurada.')}</li>
          <li>{t('Serviço de envio de e-mail: recebe o seu endereço para mandar a confirmação do cadastro e o link de nova senha.')}</li>
          <li>{t('Google: as fontes do site e, na chamada, um servidor público que ajuda a conectar os participantes (os dois recebem o seu endereço IP).')}</li>
          <li>{t('YouTube: só quando a mesa toca uma trilha. O vídeo é incorporado do YouTube, que pode gravar cookies próprios no seu navegador.')}</li>
          <li>{t('Discord: se você entrar com o Discord, recebemos dele o seu nome, e-mail e avatar. Se o mestre ligar as rolagens no Discord, o seu apelido na mesa, a rolagem, o rótulo e o resultado vão para o canal escolhido por ele.')}</li>
        </Lista>
        <P>{t('Não vendemos dados. Não há anúncios.')}</P>
      </Secao>
      <Secao titulo={t('Transferência internacional')}>
        <P>{t('Os dados ficam em servidores nos Estados Unidos, com provedores que adotam medidas de segurança, como cifragem em trânsito e controle de acesso.')}</P>
      </Secao>
      <Secao titulo={t('Segurança')}>
        <P>{t('A conexão é cifrada (HTTPS). O banco tem regras de acesso: cada pessoa só lê o que pode ver. As senhas nunca são guardadas em texto.')}</P>
      </Secao>
      <Secao titulo={t('Por quanto tempo guardamos')}>
        <P>{t('Enquanto a sua conta existir. Depois de um pedido de exclusão, apagamos em até 15 dias, salvo o que a lei obrigue a guardar.')}</P>
        <P>{t('O que você publicou na Comunidade pode ser removido junto, a pedido.')}</P>
      </Secao>
      <Secao titulo={t('Seus direitos')}>
        <P>{t('Pela LGPD (art. 18), você pode:')}</P>
        <Lista>
          <li>{t('confirmar se tratamos os seus dados e acessá-los;')}</li>
          <li>{t('corrigir dados incorretos;')}</li>
          <li>{t('pedir anonimização ou exclusão;')}</li>
          <li>{t('pedir a portabilidade;')}</li>
          <li>{t('saber com quem compartilhamos os dados;')}</li>
          <li>{t('revogar um consentimento.')}</li>
        </Lista>
        <P>{t('Para pedir, fale com a gente pelo contato no rodapé. Respondemos em até 15 dias.')}</P>
        <P>{t('Você também pode reclamar na ANPD, a Autoridade Nacional de Proteção de Dados.')}</P>
      </Secao>
      <Secao titulo={t('Menores de idade')}>
        <P>{t('O site não é para menores de 13 anos. Entre 13 e 17 anos, só com autorização e acompanhamento dos pais ou responsáveis.')}</P>
      </Secao>
      <Secao titulo={t('Mudanças nesta política')}>
        <P>{t('Quando a política mudar de forma importante, avisamos no site. A data no topo mostra a versão.')}</P>
      </Secao>
    </PaginaLegal>
  )
}
