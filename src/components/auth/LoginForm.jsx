import { useRef, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { faltaConfirmar, traduzirErroAuth } from '../../lib/erroAuth'
import { t, tx } from '../../i18n'
import Botao from '../ui/Botao'
import Captcha, { CHAVE_CAPTCHA } from './Captcha'

const DISCORD = import.meta.env.VITE_LOGIN_DISCORD === '1'

export default function LoginForm() {
  const { login, entrarComDiscord, reenviarConfirmacao, pedirNovaSenha } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [captcha, setCaptcha] = useState(null)
  const [versaoCaptcha, setVersaoCaptcha] = useState(0)
  const [reenviar, setReenviar] = useState('') // '' | 'pode' | 'enviado'
  const [esqueci, setEsqueci] = useState(false)
  const [linkEnviado, setLinkEnviado] = useState(false)
  const refEsqueci = useRef(null)
  const refRecEmail = useRef(null)

  function novoCaptcha() { setCaptcha(null); setVersaoCaptcha(v => v + 1) }

  async function reenviarEmail() {
    setError('')
    try { await reenviarConfirmacao(email, captcha); setReenviar('enviado') }
    catch (err) { setError(traduzirErroAuth(err)) }
    finally { novoCaptcha() }
  }

  async function enviarLink(e) {
    e.preventDefault()
    setError('')
    setLinkEnviado(false)
    setLoading(true)
    try {
      await pedirNovaSenha(email, captcha)
      setLinkEnviado(true) // sempre a mesma mensagem: não revela quem tem conta
    } catch (err) {
      setError(traduzirErroAuth(err))
    } finally {
      setLoading(false)
      novoCaptcha()
    }
  }

  function voltar() { setEsqueci(false); setLinkEnviado(false); setError(''); setTimeout(() => refEsqueci.current?.focus(), 0) }

  async function entrarDiscord() {
    setError('')
    try { await entrarComDiscord() }
    catch (err) { setError(traduzirErroAuth(err) || t('Erro ao entrar com o Discord. Tente novamente.')) }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    setReenviar('')
    try {
      await login(email, password, captcha)
    } catch (err) {
      setError(traduzirErroAuth(err) || t('Erro ao entrar. Verifique seus dados.'))
      if (faltaConfirmar(err)) setReenviar('pode')
    } finally {
      setLoading(false)
      novoCaptcha()
    }
  }

  if (esqueci) {
    return (
      <form onSubmit={enviarLink} className="space-y-5">
        <div>
          <label htmlFor="rec-email" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Email')}</label>
          <input
            ref={refRecEmail} id="rec-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-void border border-border text-white placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
            placeholder={t('seu@email.com')}
          />
        </div>
        {error && (
          <div className="flex items-start gap-2 text-red-400 text-sm bg-red-950/60 border border-red-800/60 rounded-xl px-4 py-3">
            <span className="shrink-0 mt-0.5">⚠</span>
            <span>{error}</span>
          </div>
        )}
        {linkEnviado && <p className="text-ok text-sm" role="status">{t('Se houver uma conta com esse e-mail, enviamos um link para criar uma senha nova. Confira a caixa de entrada e o spam.')}</p>}
        <Captcha onToken={setCaptcha} versao={versaoCaptcha} />
        <button
          type="submit"
          disabled={loading || (!!CHAVE_CAPTCHA && !captcha)}
          className="w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-sobre-acento font-semibold rounded-xl transition-colors shadow-lg shadow-purple-900/50 text-base"
        >
          {loading ? t('Enviando...') : t('Enviar link')}
        </button>
        <button type="button" onClick={voltar} className="w-full py-2 text-sm text-purple-300 hover:text-white underline">
          {t('Voltar para entrar')}
        </button>
      </form>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {DISCORD && (
        <div className="space-y-5">
          <Botao type="button" variante="contorno" tamanho="lg" className="w-full" onClick={entrarDiscord}>
            {t('Entrar com Discord')}
          </Botao>
          <div className="flex items-center gap-3 text-xs text-ink-dim" aria-hidden="true"><span className="flex-1 h-px bg-border" />{t('ou')}<span className="flex-1 h-px bg-border" /></div>
        </div>
      )}
      <div>
        <label htmlFor="login-email" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Email')}</label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-void border border-border text-white placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
          placeholder={t('seu@email.com')}
        />
      </div>
      <div>
        <label htmlFor="login-senha" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Senha')}</label>
        <input
          id="login-senha"
          type="password"
          autoComplete="current-password"
          maxLength={72}
          required
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-void border border-border text-white placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
          placeholder="••••••••"
        />
        <button type="button" ref={refEsqueci} onClick={() => { setEsqueci(true); setError(''); setReenviar(''); setTimeout(() => refRecEmail.current?.focus(), 0) }}
          className="mt-1.5 py-1 text-sm text-purple-300 hover:text-white underline">
          {t('Esqueci minha senha')}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 text-red-400 text-sm bg-red-950/60 border border-red-800/60 rounded-xl px-4 py-3">
          <span className="shrink-0 mt-0.5">⚠</span>
          <span>{error}</span>
        </div>
      )}
      {reenviar === 'pode' && (
        <button type="button" onClick={reenviarEmail} disabled={!!CHAVE_CAPTCHA && !captcha}
          className="w-full py-2 text-sm text-purple-300 hover:text-white underline disabled:opacity-50">
          {t('Reenviar o e-mail de confirmação')}
        </button>
      )}
      {reenviar === 'enviado' && <p className="text-ok text-sm text-center" role="status">{t('Enviamos de novo. Confira a caixa de entrada e o spam.')}</p>}

      <Captcha onToken={setCaptcha} versao={versaoCaptcha} />

      <button
        type="submit"
        disabled={loading || (!!CHAVE_CAPTCHA && !captcha)}
        className="w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-sobre-acento font-semibold rounded-xl transition-colors shadow-lg shadow-purple-900/50 text-base"
      >
        {loading ? t('Entrando...') : tx('conta', 'Entrar')}
      </button>
    </form>
  )
}
