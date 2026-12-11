import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { traduzirErroAuth } from '../../lib/erroAuth'
import { Link } from 'react-router-dom'
import { ORIGENS_CADASTRO } from '../../lib/origemCadastro'
import { t } from '../../i18n'
import Botao from '../ui/Botao'
import Captcha, { CHAVE_CAPTCHA } from './Captcha'
import Selo from '../marca/Selo'

const DISCORD = import.meta.env.VITE_LOGIN_DISCORD === '1'
const ORIGENS = ORIGENS_CADASTRO
const ROTULOS_ORIGEM = () => ({
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', discord: 'Discord',
  amigo: t('Indicação de amigo ou mestre'), busca: t('Busca no Google'), outro: t('Outro'),
})

export default function RegisterForm({ onSwitchToLogin }) {
  const { register, entrarComDiscord } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [origem, setOrigem] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)
  const [captcha, setCaptcha] = useState(null)
  const [versaoCaptcha, setVersaoCaptcha] = useState(0)

  async function entrarDiscord() {
    setError('')
    try { await entrarComDiscord() }
    catch (err) { setError(traduzirErroAuth(err) || t('Erro ao entrar com o Discord. Tente novamente.')) }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setError(t('As senhas não coincidem.'))
      return
    }
    if (password.length < 6) {
      setError(t('A senha deve ter pelo menos 6 caracteres.'))
      return
    }
    setLoading(true)
    try {
      // sem confirmação de e-mail, a sessão já vem e o site entra sozinho
      const { precisaConfirmar } = await register(email, password, captcha, origem)
      if (precisaConfirmar) setSuccess(true)
    } catch (err) {
      setError(traduzirErroAuth(err) || t('Erro ao registrar. Tente novamente.'))
    } finally {
      setLoading(false)
      setCaptcha(null)
      setVersaoCaptcha(v => v + 1)
    }
  }

  if (success) {
    return (
      <div className="space-y-5 text-center py-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl moldura-cantos" style={{ background: 'var(--raised)' }}>
          <Selo tamanho={34} />
        </div>
        <div>
          <h3 className="text-white font-semibold text-lg">{t('Conta criada!')}</h3>
          <p className="text-purple-400 text-sm mt-2">
            {t('Enviamos um link para')} <strong className="text-white">{email}</strong>{t('. Clique nele para ativar a conta (veja também o spam) e depois entre.')}
          </p>
        </div>
        <button
          onClick={onSwitchToLogin}
          className="w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 text-sobre-acento font-semibold rounded-xl transition-colors shadow-lg shadow-purple-900/50 text-base"
        >
          {t('Ir para o login')}
        </button>
      </div>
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
        <label htmlFor="reg-email" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Email')}</label>
        <input
          id="reg-email"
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
        <label htmlFor="reg-senha" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Senha')}</label>
        <input
          id="reg-senha"
          type="password"
          autoComplete="new-password"
          maxLength={72}
          required
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-void border border-border text-white placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
          placeholder={t('Mínimo 6 caracteres')}
        />
      </div>
      <div>
        <label htmlFor="reg-confirmar" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Confirmar senha')}</label>
        <input
          id="reg-confirmar"
          type="password"
          autoComplete="new-password"
          maxLength={72}
          required
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-void border border-border text-white placeholder-ink-dim focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
          placeholder="••••••••"
        />
      </div>

      <div>
        <label htmlFor="origem" className="block text-sm font-medium text-purple-200 mb-1.5">{t('Como conheceu o Dado & Pena?')} <span className="text-ink-dim font-normal">{t('(opcional)')}</span></label>
        <select
          id="origem" value={origem} onChange={e => setOrigem(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-void border border-border text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
        >
          <option value="">{t('Prefiro não dizer')}</option>
          {ORIGENS.map(o => <option key={o} value={o}>{ROTULOS_ORIGEM()[o]}</option>)}
        </select>
      </div>

      {error && (
        <div className="flex items-start gap-2 text-red-400 text-sm bg-red-950/60 border border-red-800/60 rounded-xl px-4 py-3">
          <span className="shrink-0 mt-0.5">⚠</span>
          <span>{error}</span>
        </div>
      )}

      <Captcha onToken={setCaptcha} versao={versaoCaptcha} />

      <p className="text-xs text-ink-dim text-center">
        {t('Ao criar a conta, você concorda com os')} <Link to="/termos" className="underline hover:text-white">{t('Termos de uso')}</Link> {t('e a')} <Link to="/privacidade" className="underline hover:text-white">{t('Política de Privacidade')}</Link>.
      </p>

      <button
        type="submit"
        disabled={loading || (!!CHAVE_CAPTCHA && !captcha)}
        className="w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-sobre-acento font-semibold rounded-xl transition-colors shadow-lg shadow-purple-900/50 text-base"
      >
        {loading ? t('Criando conta...') : t('Criar conta')}
      </button>
    </form>
  )
}
