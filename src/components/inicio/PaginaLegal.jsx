import { Link, useNavigate } from 'react-router-dom'
import Marca from '../marca/Marca'
import Botao from '../ui/Botao'
import RodapeSite from './RodapeSite'
import { CONTATO } from '../../lib/contato'
import { t } from '../../i18n'

/** Seção com h2; os filhos são <P> e <Lista>. */
export function Secao({ titulo, children }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-ink">{titulo}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

export function P({ children }) {
  return <p className="text-base leading-relaxed text-ink-dim">{children}</p>
}

export function Lista({ children }) {
  return <ul className="list-disc space-y-2 pl-6 text-base leading-relaxed text-ink-dim">{children}</ul>
}

/** Moldura comum de Termos e Privacidade (F69-B). */
export default function PaginaLegal({ titulo, children }) {
  const navigate = useNavigate()
  const voltar = () => (window.history.length > 1 ? navigate(-1) : navigate('/'))
  return (
    <div className="flex min-h-screen flex-col bg-void text-ink">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Link to="/"><Marca tamanho="sm" /></Link>
        <Botao variante="contorno" tamanho="md" onClick={voltar}>{t('Voltar')}</Botao>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-bold text-ink">{titulo}</h1>
        <p className="mt-2 text-sm text-ink-dim">{t('Última atualização: 11 de dezembro de 2026')}</p>
        {children}
        <p className="mt-10 text-base leading-relaxed text-ink-dim">
          {t('Dúvidas sobre este documento: fale com a gente pelo contato no rodapé.')}
          {CONTATO.email && <> <a className="text-accent-400 underline" href={`mailto:${CONTATO.email}`}>{CONTATO.email}</a></>}
          {!CONTATO.link && <> {t('Canal de contato em configuração.')}</>}
        </p>
      </main>
      <RodapeSite />
    </div>
  )
}
