import Modal from './Modal'
import Botao from './Botao'
import { plataformaDoAgente } from '../../lib/instalarApp'
import { t } from '../../i18n'

/** Fase 70 C — passos para instalar o site como app, conforme a plataforma. */
export default function ComoInstalar({ onFechar }) {
  const plataforma = plataformaDoAgente(navigator.userAgent)
  const passos = {
    ios: [t('Abra o site no Safari.'), t('Toque em Compartilhar.'), t('Escolha "Adicionar à Tela de Início".')],
    android: [t('Abra o site no Chrome.'), t('Toque no menu ⋮.'), t('Escolha "Instalar app" ou "Adicionar à tela inicial".')],
    computador: [t('Abra o site no Chrome ou no Edge.'), t('Clique no ícone de instalar na barra de endereço, ou abra o menu.'), t('Escolha "Instalar Dado & Pena".')],
  }[plataforma]
  return (
    <Modal
      onFechar={onFechar} tamanho="sm" titulo={t('Instalar o app')}
      rodape={<Botao variante="primario" onClick={onFechar}>{t('Fechar')}</Botao>}
    >
      <ol className="list-decimal pl-5 space-y-2 text-sm text-ink">
        {passos.map(p => <li key={p}>{p}</li>)}
      </ol>
    </Modal>
  )
}
