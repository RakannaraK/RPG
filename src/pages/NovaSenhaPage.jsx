import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { traduzirErroAuth } from '../lib/erroAuth'
import Marca from '../components/marca/Marca'
import Selo from '../components/marca/Selo'
import { t } from '../i18n'

const campo = 'w-full px-4 py-3 rounded-xl bg-void border border-border text-white placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all'

// Rota pública: o link do e-mail traz a sessão de recuperação (o supabase-js lê da URL).
// Nunca mostramos error_description da URL: sem sessão, a frase é sempre a mesma.
export default function NovaSenhaPage() {
  const { session, loading, trocarSenha } = useAuth()
  const navigate = useNavigate()
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [pronto, setPronto] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    if (senha !== confirmar) return setErro(t('As senhas não coincidem.'))
    if (senha.length < 6) return setErro(t('A senha deve ter pelo menos 6 caracteres.'))
    setSalvando(true)
    try {
      await trocarSenha(senha)
      setPronto(true)
      setTimeout(() => navigate('/dashboard', { replace: true }), 1200)
    } catch (err) {
      setErro(traduzirErroAuth(err))
      setSalvando(false)
    }
  }

  let corpo
  const semFormulario = loading || !session || session.user?.is_anonymous
  if (loading) {
    corpo = <div className="flex justify-center py-6"><Selo tamanho={34} pulso /></div>
  } else if (!session || session.user?.is_anonymous) {
    corpo = (
      <div className="space-y-5 text-center">
        <p className="text-purple-200 text-sm">{t('Este link não vale mais. Peça um novo na tela de entrar.')}</p>
        <Link to="/" className="block w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 text-sobre-acento font-semibold rounded-xl transition-colors text-base">
          {t('Ir para a tela de entrar')}
        </Link>
      </div>
    )
  } else {
    corpo = (
      <form onSubmit={enviar} className="space-y-5">
        <h1 className="text-white font-semibold text-lg text-center">{t('Nova senha')}</h1>
        <div>
          <label htmlFor="ns1" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Nova senha')}</label>
          <input id="ns1" type="password" required autoComplete="new-password" maxLength={72} value={senha} onChange={e => setSenha(e.target.value)} className={campo} placeholder={t('Mínimo 6 caracteres')} />
        </div>
        <div>
          <label htmlFor="ns2" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Confirmar senha')}</label>
          <input id="ns2" type="password" required autoComplete="new-password" maxLength={72} value={confirmar} onChange={e => setConfirmar(e.target.value)} className={campo} placeholder="••••••••" />
        </div>
        {erro && (
          <div className="flex items-start gap-2 text-red-400 text-sm bg-red-950/60 border border-red-800/60 rounded-xl px-4 py-3" role="alert">
            <span className="shrink-0 mt-0.5">⚠</span><span>{erro}</span>
          </div>
        )}
        {pronto && <p className="text-ok text-sm text-center" role="status">{t('Senha alterada! Entrando...')}</p>}
        <button type="submit" disabled={salvando}
          className="w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-sobre-acento font-semibold rounded-xl transition-colors shadow-lg shadow-purple-900/50 text-base">
          {salvando ? t('Salvando...') : t('Salvar senha nova')}
        </button>
      </form>
    )
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {semFormulario && <h1 className="sr-only">{t('Nova senha')}</h1>}
        <div className="mb-8 flex flex-col items-center text-center"><Marca tamanho="lg" /></div>
        <div className="velino moldura-cantos moldura-cantos-g border border-purple-800/60 rounded-2xl shadow-2xl shadow-black/60 px-8 py-7">
          {corpo}
        </div>
      </div>
    </main>
  )
}
