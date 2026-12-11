import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { useMatch } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useChamada } from '../../hooks/useChamada'
import Botao from '../ui/Botao'
import Icone from '../ui/Icone'
import Avatar from '../ui/Avatar'
import Modal from '../ui/Modal'
import { useMembrosMesa } from '../../hooks/useMembrosMesa'
import { t, tx } from '../../i18n'

/**
 * Fase 65 — chamada de voz e vídeo da mesa. Montada uma vez no App (fora da
 * transição de página): a chamada segue ao trocar de ficha, sessão ou mapa, e
 * acaba ao sair da mesa. Fica no canto superior direito, abaixo da barra do
 * mapa: o canto inferior esquerdo é da trilha e o inferior direito, dos desafios.
 */
export default function BarraChamada() {
  const mesaId = useMatch('/mesa/:id/*')?.params.id
  const { session } = useAuth()
  const meuId = session?.user?.id
  if (!mesaId || !meuId) return null
  return <ChamadaDaMesa key={mesaId} mesaId={mesaId} />
}

/** Quem está falando agora: um AnalyserNode por fluxo, lido ~10 vezes por segundo. */
function useFalando(fluxos, ativo) {
  const [falando, setFalando] = useState([])
  useEffect(() => {
    if (!ativo) return
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const medidores = Object.entries(fluxos)
      .filter(([, s]) => s.getAudioTracks().length)
      .map(([id, s]) => {
        const an = ctx.createAnalyser()
        an.fftSize = 512
        ctx.createMediaStreamSource(s).connect(an)
        return { id, an, buf: new Uint8Array(an.fftSize) }
      })
    const timer = setInterval(() => {
      const ids = medidores.filter(({ an, buf }) => {
        an.getByteTimeDomainData(buf)
        return buf.some(v => Math.abs(v - 128) > 12)
      }).map(m => m.id)
      setFalando(antes => (antes.join() === ids.join() ? antes : ids))
    }, 100)
    return () => { clearInterval(timer); ctx.close().catch(() => {}) }
  }, [fluxos, ativo])
  return falando
}

const GESTORES = ['mestre', 'co-mestre']
const MQ = '(min-width: 768px)'
const assinarMQ = cb => { const m = window.matchMedia(MQ); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) }
const useLargo = () => useSyncExternalStore(assinarMQ, () => window.matchMedia(MQ).matches, () => true)

function Audio({ fluxo }) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) ref.current.srcObject = fluxo }, [fluxo])
  return <audio ref={ref} autoPlay />
}

function Quadro({ p, fluxo, eu, falando, cam, tela, className = '', onAmpliar }) {
  const ref = useRef(null)
  const video = cam && fluxo?.getVideoTracks().length > 0
  useEffect(() => { if (ref.current) ref.current.srcObject = fluxo }, [fluxo, video])
  const nome = eu ? t('{nome} (você)', { nome: p.nome }) : p.nome
  const corpo = video
    ? <video ref={ref} autoPlay playsInline muted className={`w-full h-full ${tela ? 'object-contain' : 'object-cover'} ${eu && !tela ? '-scale-x-100' : ''}`} />
    : <Avatar url={p.avatar} nome={p.nome} tamanho="md" />
  const base = 'w-full h-full flex items-center justify-center'
  return (
    <li className={`relative aspect-video rounded-lg overflow-hidden bg-void ring-2 pointer-events-auto ${falando ? 'ring-accent-400' : 'ring-transparent'} ${className}`}>
      {video
        ? <button type="button" onClick={onAmpliar} aria-label={t('Ampliar {nome}', { nome: p.nome })} className={`${base} cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-400`}>{corpo}</button>
        : <div className={base}>{corpo}</div>}
      {p.ligacao && <span role="status" className="absolute top-1 inset-x-1 text-center text-xs text-ink bg-bg/80 rounded">{p.ligacao === 'sem' ? t('Sem ligação') : t('Reconectando…')}</span>}
      <span className="absolute bottom-0 inset-x-0 px-1.5 py-0.5 text-xs text-ink bg-bg/80 truncate flex items-center gap-1 pointer-events-none">
        {!p.mic && <><Icone nome="mudo" tamanho={12} /><span className="sr-only">{t('Microfone desligado')}</span></>}
        {tela ? t('Tela de {nome}', { nome: p.nome }) : nome}
      </span>
    </li>
  )
}

function VideoGrande({ fluxo }) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) ref.current.srcObject = fluxo }, [fluxo])
  return <video ref={ref} autoPlay playsInline muted className="w-full max-h-[70vh] object-contain bg-void rounded-lg" />
}

function ChamadaDaMesa({ mesaId }) {
  const ch = useChamada(mesaId)
  const { membros } = useMembrosMesa(mesaId)
  const largo = useLargo()
  const [recolhido, setRecolhido] = useState(false)
  const [ampliado, setAmpliado] = useState(null)
  const [modo, setModo] = useState(() => { try { return localStorage.getItem('dp-chamada-modo') === 'mesa' ? 'mesa' : 'lista' } catch { return 'lista' } })
  const mesa = modo === 'mesa'
  const falando = useFalando(ch.fluxos, ch.naChamada && (mesa || !recolhido))

  function alternarModo() {
    const novo = mesa ? 'lista' : 'mesa'
    setModo(novo)
    try { localStorage.setItem('dp-chamada-modo', novo) } catch { /* noop */ }
  }

  const aviso = ch.erro && <p role="alert" className="text-xs text-harm">{ch.erro}</p>
  const caixa = 'fixed top-14 right-3 z-[45] max-w-[calc(100vw-1.5rem)] print:hidden'

  if (!ch.naChamada) {
    const n = ch.participantes.length
    return (
      <section aria-label={t('Chamada da mesa')} className={`${caixa} flex flex-col items-end gap-1`}>
        <Botao tamanho="sm" variante="contorno" onClick={ch.entrar} disabled={ch.estado === 'entrando'} className="bg-raised/95">
          <Icone nome="pessoas" tamanho={14} />
          {ch.estado === 'entrando' ? t('Entrando…') : t('Entrar na chamada')}
          {n > 0 && <span className="text-ink-dim">· {n}</span>}
        </Botao>
        {aviso}
      </section>
    )
  }

  const outros = Object.entries(ch.fluxos).filter(([id]) => id !== ch.meuId)
  const quadro = (p, className) => {
    const eu = p.id === ch.meuId
    const tela = eu ? ch.telaLigada : p.tela
    return <Quadro key={p.id} p={p} eu={eu} fluxo={ch.fluxos[p.id]} falando={falando.includes(p.id)} cam={tela || (eu ? ch.camLigada : p.cam)} tela={tela} className={className} onAmpliar={() => setAmpliado(p.id)} />
  }
  const alvo = ampliado && ch.participantes.find(p => p.id === ampliado)
  const grande = alvo && (
    <Modal tamanho="xl" titulo={(alvo.id === ch.meuId ? ch.telaLigada : alvo.tela) ? t('Tela de {nome}', { nome: alvo.nome }) : alvo.nome} onFechar={() => setAmpliado(null)}>
      <VideoGrande fluxo={ch.fluxos[alvo.id]} />
    </Modal>
  )

  const botoes = (
    <>
      <Botao tamanho="sm" variante={ch.micLigado ? 'secundario' : 'perigo'} aria-pressed={ch.micLigado} aria-label={t('Microfone')} onClick={ch.alternarMic}>
        <Icone nome={ch.micLigado ? 'volume' : 'mudo'} tamanho={14} /> {t('Mic')}
      </Botao>
      <Botao tamanho="sm" variante={ch.camLigada ? 'primario' : 'secundario'} aria-pressed={ch.camLigada} aria-label={t('Câmera')} onClick={ch.alternarCam}>
        {t('Câmera')}
      </Botao>
      {navigator.mediaDevices?.getDisplayMedia && (
        <Botao tamanho="sm" variante={ch.telaLigada ? 'primario' : 'secundario'} aria-pressed={ch.telaLigada} onClick={ch.alternarTela}>
          {t('Tela')}
        </Botao>
      )}
      <Botao tamanho="sm" variante={mesa ? 'primario' : 'secundario'} aria-pressed={mesa} onClick={alternarModo}>{t('Modo mesa')}</Botao>
      <Botao tamanho="sm" variante="perigo" aria-label={t('Sair da chamada')} onClick={ch.sair}>{tx('chamada', 'Sair')}</Botao>
    </>
  )
  const audios = outros.map(([id, f]) => <Audio key={id} fluxo={f} />)

  if (mesa && largo) {
    const cabeceira = GESTORES.flatMap(papel => membros.filter(m => m.role === papel)).map(m => ch.participantes.find(p => p.usuarioId === m.usuario_id)).find(Boolean)
    const resto = ch.participantes.filter(p => p !== cabeceira)
    const lado = 'absolute top-1/2 -translate-y-1/2 w-48 flex flex-col gap-2'
    return (
      <section aria-label={t('Chamada da mesa')} className="fixed inset-0 z-[45] pointer-events-none print:hidden">
        {audios}
        {cabeceira && <ul className="absolute top-14 left-1/2 -translate-x-1/2 w-64">{quadro(cabeceira)}</ul>}
        <ul className={`${lado} left-3`}>{resto.filter((_, i) => i % 2 === 0).map(p => quadro(p))}</ul>
        <ul className={`${lado} right-3`}>{resto.filter((_, i) => i % 2 === 1).map(p => quadro(p))}</ul>
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-1">
          {aviso}
          <div className="flex items-center gap-1.5 rounded-full border border-border bg-raised/95 backdrop-blur-md shadow-nivel-3 px-2 py-1.5">{botoes}</div>
        </div>
        {grande}
      </section>
    )
  }

  if (mesa) {
    return (
      <section aria-label={t('Chamada da mesa')} className="fixed top-14 inset-x-0 z-[45] pointer-events-none print:hidden">
        {audios}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto bg-raised/95 px-2 py-1">{botoes}</div>
        <ul className="flex gap-2 overflow-x-auto px-2 py-1">{ch.participantes.map(p => quadro(p, 'w-36 shrink-0'))}</ul>
        {aviso}
        {grande}
      </section>
    )
  }

  return (
    <section aria-label={t('Chamada da mesa')} className={`${caixa} w-72 rounded-2xl border border-border bg-raised/95 backdrop-blur-md shadow-nivel-3 p-2 space-y-2`}>
      {audios}
      <p className="text-xs text-ink-dim px-1">{t('{n} na chamada', { n: ch.participantes.length })}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Botao tamanho="sm" variante="fantasma" aria-expanded={!recolhido} aria-label={t('Quadros da chamada')} onClick={() => setRecolhido(v => !v)}>
          <Icone nome={recolhido ? 'chevron-baixo' : 'chevron-cima'} tamanho={14} />
        </Botao>
        <span className="flex-1" />
        {botoes}
      </div>
      {!recolhido && (
        <ul className="grid grid-cols-2 gap-1.5 max-h-[40vh] overflow-y-auto">
          {ch.participantes.map(p => quadro(p))}
        </ul>
      )}
      {aviso}
      {grande}
    </section>
  )
}
