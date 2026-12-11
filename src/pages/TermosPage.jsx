import PaginaLegal, { Secao, P, Lista } from '../components/inicio/PaginaLegal'
import { t } from '../i18n'

export default function TermosPage() {
  return (
    <PaginaLegal titulo={t('Termos de uso')}>
      <Secao titulo={t('O que é o Dado & Pena')}>
        <P>{t('O Dado & Pena é um site gratuito de fichas de RPG e mesa virtual.')}</P>
        <P>{t('Ao usar o site, você aceita estes termos. Se não concordar, não use.')}</P>
      </Secao>
      <Secao titulo={t('Sua conta')}>
        <P>{t('Você cuida da sua própria senha. Não a divida com ninguém.')}</P>
        <P>{t('O site não é para menores de 13 anos. Entre 13 e 17 anos, só com autorização e acompanhamento dos pais ou responsáveis.')}</P>
      </Secao>
      <Secao titulo={t('Seu conteúdo')}>
        <Lista>
          <li>{t('O que você cria e envia continua sendo seu.')}</li>
          <li>{t('Você nos dá permissão apenas para guardar, mostrar e transmitir esse conteúdo dentro do site, para quem você escolheu: a sua mesa ou, se publicar na Comunidade, todos os visitantes.')}</li>
          <li>{t('Você garante que tem direito sobre o que envia.')}</li>
          <li>{t('Não envie texto de livro, arte ou logotipo de terceiros sem autorização.')}</li>
        </Lista>
      </Secao>
      <Secao titulo={t('O que não é permitido')}>
        <Lista>
          <li>{t('Conteúdo ilegal, assédio ou discurso de ódio.')}</li>
          <li>{t('Conteúdo sexual envolvendo menores.')}</li>
          <li>{t('Dados pessoais de outras pessoas sem permissão.')}</li>
          <li>{t('Spam.')}</li>
          <li>{t('Tentar invadir, sobrecarregar ou burlar a segurança do site.')}</li>
          <li>{t('Automatizar contas.')}</li>
        </Lista>
      </Secao>
      <Secao titulo={t('Moderação')}>
        <P>{t('Podemos remover conteúdo denunciado ou que viole estes termos. Em casos graves ou repetidos, podemos suspender a conta.')}</P>
      </Secao>
      <Secao titulo={t('O serviço')}>
        <P>{t('O site é oferecido no estado em que está, de graça. Ele pode mudar, ter falhas ou ficar fora do ar.')}</P>
        <P>{t('Guarde cópia do que for importante. O site permite baixar a mesa e imprimir fichas.')}</P>
      </Secao>
      <Secao titulo={t('Responsabilidade')}>
        <P>{t('Na medida em que a lei permite, não respondemos por perda de dados nem por danos indiretos. Nada aqui limita os direitos do consumidor previstos em lei.')}</P>
      </Secao>
      <Secao titulo={t('Encerrar a conta')}>
        <P>{t('Você pode pedir a exclusão da sua conta a qualquer momento, pelo contato no rodapé.')}</P>
      </Secao>
      <Secao titulo={t('Lei e foro')}>
        <P>{t('Valem as leis brasileiras. O foro é o do domicílio do consumidor.')}</P>
      </Secao>
      <Secao titulo={t('Mudanças nestes termos')}>
        <P>{t('Quando mudarmos os termos, avisamos no site. Continuar usando depois do aviso significa aceitar a mudança.')}</P>
      </Secao>
    </PaginaLegal>
  )
}
