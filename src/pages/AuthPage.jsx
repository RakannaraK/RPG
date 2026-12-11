import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LoginForm from '../components/auth/LoginForm'
import RegisterForm from '../components/auth/RegisterForm'
import Marca from '../components/marca/Marca'
import Botao from '../components/ui/Botao'
import Icone from '../components/ui/Icone'
import RodapeSite from '../components/inicio/RodapeSite'
import ComoInstalar from '../components/ui/ComoInstalar'
import { usePreferencias } from '../context/PreferenciasContext'
import { IDIOMAS, idiomaAtual, t, trocarIdioma, tx } from '../i18n'

const blocos = () => [
  { icone: 'ajustes', titulo: t('Ficha com as regras do seu sistema'), texto: t('Monte atributos, perícias, fórmulas, raças, classes e XP sem programar, ou comece de um modelo pronto.') },
  { icone: 'mapa', titulo: t('Mesa virtual de verdade'), texto: t('Mapa com paredes, linha de visão, luz de tocha, névoa de guerra e efeitos de magia.') },
  { icone: 'dado', titulo: t('Sessão ao vivo e combate'), texto: t('Iniciativa, alvo em área, barras no token e dados 3D que todo mundo vê rolar.') },
  { icone: 'vivo', titulo: t('Voz e vídeo na própria mesa'), texto: t('Chamada de até 8 pessoas sem sair do site.') },
  { icone: 'chama', titulo: t('Clima de campanha'), texto: t('Trilha do YouTube tocando para todos, cinemáticas e efeitos de cena.') },
  { icone: 'pasta', titulo: t('Campanha organizada'), texto: t('Enciclopédia com revelação aos poucos, agenda, baú do grupo, bestiário e gerador de NPC.') },
]

const passos = () => [
  t('Crie a mesa e escolha um sistema pronto ou monte o seu.'),
  t('Mande o link do convite para os jogadores.'),
  t('Joguem: ficha, mapa, dados e chamada no mesmo lugar.'),
]

const perguntas = () => [
  [t('É grátis mesmo?'), t('Sim. Não há plano pago nem limite de mesas, fichas, perícias ou habilidades.')],
  [t('Os jogadores precisam criar conta?'), t('Não. Eles entram pelo link de convite como convidados. Quem quiser guardar as próprias fichas cria uma conta grátis depois.')],
  [t('Meu sistema funciona aqui?'), t('Funciona com sistemas de qualquer tipo: você define atributos, perícias, fórmulas, rolagens, raças e classes. Há modelos prontos para começar, e na Comunidade os mestres compartilham sistemas.')],
  [t('Funciona no celular?'), t('Sim, no navegador, e dá para instalar como aplicativo na tela inicial.')],
  [t('Preciso instalar alguma coisa?'), t('Não. Tudo roda no navegador.')],
  [t('Em quais idiomas?'), t('Português, inglês e espanhol.')],
]

export default function AuthPage() {
  const [mode, setMode] = useState('login')
  const [instalando, setInstalando] = useState(false)
  const cartao = useRef(null)
  const { reduzido } = usePreferencias()
  const navigate = useNavigate()

  // Troca a aba, leva até o cartão e foca o primeiro campo
  function irParaCartao(aba) {
    setMode(aba)
    cartao.current?.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth', block: 'center' })
    setTimeout(() => cartao.current?.querySelector('input')?.focus({ preventScroll: true }), 50)
  }

  const aba = (id) => `flex-1 py-4 text-sm font-semibold transition-colors ${
    mode === id
      ? 'text-white bg-purple-900/40 border-b-2 border-purple-500'
      : 'text-purple-400 hover:text-purple-200'
  }`

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Glows decorativos */}
      <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-purple-700/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-purple-900/20 rounded-full blur-2xl pointer-events-none" />

      {/* Topo */}
      <header className="relative z-10 max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
        <Marca compacta />
        <div className="flex items-center gap-2">
          <select value={idiomaAtual()} onChange={e => trocarIdioma(e.target.value)} className="campo" aria-label={t('Idioma')}>
            {IDIOMAS.map(i => <option key={i.id} value={i.id}>{i.nome}</option>)}
          </select>
          <Botao variante="contorno" onClick={() => irParaCartao('login')}>{tx('conta', 'Entrar')}</Botao>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4">
        {/* Destaque */}
        <section className="grid lg:grid-cols-2 gap-10 items-center pt-6 lg:pt-12">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-ink leading-tight">
              {t('Sua mesa inteira, de graça, com as regras do seu sistema.')}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-ink-dim">
              {t('Fichas que calculam sozinhas, mapa com paredes e luz, chamada de voz e vídeo e sessão ao vivo. O jogador entra pelo link, sem criar conta.')}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Botao variante="primario" tamanho="lg" onClick={() => irParaCartao('register')}>{t('Criar conta grátis')}</Botao>
              <Botao variante="contorno" tamanho="lg" onClick={() => navigate('/comunidade')}>{t('Experimentar sem conta')}</Botao>
            </div>
            <p className="mt-4 text-xs text-ink-dim">
              {t('Sem plano pago, sem limite de mesas, fichas, perícias ou habilidades.')}
            </p>
          </div>

          <div ref={cartao} className="w-full max-w-md mx-auto lg:mx-0 lg:ml-auto">
            <div className="velino moldura-cantos moldura-cantos-g backdrop-blur border border-purple-800/60 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
              <div role="tablist" className="flex border-b border-purple-900/80">
                <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')} className={aba('login')}>{tx('conta', 'Entrar')}</button>
                <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => setMode('register')} className={aba('register')}>{t('Criar conta')}</button>
              </div>
              <div className="px-6 sm:px-8 py-7">
                {mode === 'login' ? (
                  <LoginForm onSwitchToRegister={() => setMode('register')} />
                ) : (
                  <RegisterForm onSwitchToLogin={() => setMode('login')} />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Tudo o que a mesa precisa */}
        <section className="mt-20">
          <h2 className="text-2xl font-bold text-ink">{t('Tudo o que a mesa precisa')}</h2>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {blocos().map(b => (
              <div key={b.titulo} className="velino border border-border rounded-2xl p-5">
                <Icone nome={b.icone} tamanho={24} className="text-purple-400" />
                <h3 className="mt-3 font-semibold text-ink">{b.titulo}</h3>
                <p className="mt-1 text-sm text-ink-dim">{b.texto}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Como funciona */}
        <section className="mt-20">
          <h2 className="text-2xl font-bold text-ink">{t('Como funciona')}</h2>
          <ol className="mt-6 grid md:grid-cols-3 gap-4">
            {passos().map((p, i) => (
              <li key={p} className="flex gap-3 items-start">
                <span className="shrink-0 w-8 h-8 rounded-full border border-purple-600 text-purple-300 flex items-center justify-center text-sm font-bold" aria-hidden="true">{i + 1}</span>
                <span className="text-ink-dim pt-1">{p}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Perguntas frequentes */}
        <section className="mt-20 max-w-3xl">
          <h2 className="text-2xl font-bold text-ink">{t('Perguntas frequentes')}</h2>
          <div className="mt-6 space-y-2">
            {perguntas().map(([q, a]) => (
              <details key={q} className="velino border border-border rounded-xl px-4 py-3">
                <summary className="cursor-pointer font-medium text-ink min-h-[24px]">{q}</summary>
                <p className="mt-2 text-sm text-ink-dim">{a}</p>
                {q === t('Funciona no celular?') && (
                  <button type="button" onClick={() => setInstalando(true)} className="mt-2 min-h-[24px] text-sm text-purple-300 underline hover:text-white">{t('Ver como instalar')}</button>
                )}
              </details>
            ))}
            <details className="velino border border-border rounded-xl px-4 py-3">
              <summary className="cursor-pointer font-medium text-ink min-h-[24px]">{t('O que vocês fazem com os meus dados?')}</summary>
              <p className="mt-2 text-sm text-ink-dim">
                {t('O necessário para o site funcionar, mais estatísticas de uso que não identificam ninguém. Leia a')}{' '}
                <Link to="/privacidade" className="text-purple-300 underline hover:text-white">{t('Política de Privacidade')}</Link>.
              </p>
            </details>
          </div>
        </section>
      </main>

      <RodapeSite />
      {instalando && <ComoInstalar onFechar={() => setInstalando(false)} />}
    </div>
  )
}
