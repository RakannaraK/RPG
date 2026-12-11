import { Link } from 'react-router-dom'
import { CONTATO } from '../../lib/contato'
import { NOME_SITE } from '../../lib/marca'
import { t } from '../../i18n'

const LINK = 'inline-flex items-center min-h-[24px] text-purple-300 hover:text-white underline-offset-2 hover:underline'

export default function RodapeSite() {
  return (
    <footer className="relative z-10 border-t border-border mt-16 py-8">
      <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between text-sm">
        <nav aria-label={t('Links do rodapé')} className="flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/termos" className={LINK}>{t('Termos de uso')}</Link>
          <Link to="/privacidade" className={LINK}>{t('Privacidade')}</Link>
          <Link to="/comunidade" className={LINK}>{t('Comunidade')}</Link>
          {CONTATO.discord && (
            <a href={CONTATO.discord} target="_blank" rel="noopener noreferrer" className={LINK}>Discord<span aria-hidden="true"> ↗</span><span className="sr-only">{t('(abre em nova aba)')}</span></a>
          )}
          {CONTATO.email && <a href={`mailto:${CONTATO.email}`} className={LINK}>{t('Contato')}</a>}
        </nav>
        <p className="text-ink-dim">© {NOME_SITE}</p>
      </div>
    </footer>
  )
}
