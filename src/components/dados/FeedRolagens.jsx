import { useState, useEffect, useRef, useId } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { usePreferencias } from '../../context/PreferenciasContext'
import { playDiceNotify } from '../../lib/diceSound'
import { tocarSomProprio } from '../../audio/somProprio'
import { descreverResultado } from '../../lib/resolutionEngine'
import { tocarSomAcao } from '../../audio/actionSynth'
import { deveMostrar } from '../../lib/bandejaDados'
import Dice3D from './Dice3D'
import { bandejaSuportada } from './BandejaDados'
import Ilustra from '../arte/Ilustra'
import { naturalD20 } from '../../lib/natural'
import { normalizarRolagem, normalizarRolagens } from '../../lib/rolagemSegura'
import { useMembrosMesa } from '../../hooks/useMembrosMesa'
import ErrorBoundary from '../ErrorBoundary'
import { t, tn, locale } from '../../i18n'

const COR_TXT = { verde: 'text-ok', ambar: 'text-dice-400', vermelho: 'text-harm', roxo: 'text-accent-300' }
const COR_CARD = { verde: 'border-ok/50', ambar: 'border-dice-500/50', vermelho: 'border-harm/50', roxo: 'border-border' }
const CARTAS_3D = 5 // PC-11: cada dado 3D é uma cena montada; só nas cartas mais novas

// 23.3 — resultado nos MODOS de resolução (sucessos/roll_under/faixas)
function ResultadoModo({ rolagem, animando, ehMeu, com3D, minhaSkin }) {
  const { rotulo, notacao, resultado_estruturado, created_at } = rolagem
  const desc = descreverResultado(resultado_estruturado)
  const dados = rolagem.resultados?.dados || []
  const corTxt = COR_TXT[desc?.cor] || COR_TXT.roxo
  const critico = desc?.cor === 'ambar'

  return (
    <div className={`bg-raised/60 border rounded-xl p-3 space-y-2 ${COR_CARD[desc?.cor] || COR_CARD.roxo} ${critico ? 'crit-glow' : ''}`}>
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div className="flex items-baseline gap-2 flex-wrap min-w-0">
          <span className="text-accent-300 text-xs font-semibold shrink-0">{rolagem._nome}</span>
          {rotulo && <span className="text-ink text-sm font-medium">{rotulo}</span>}
          <span className="text-ink-dim font-mono text-xs shrink-0">{notacao}</span>
        </div>
        <span className="text-ink-dim text-xs shrink-0">{tempoRelativo(created_at)}</span>
      </div>

      {/* Dados: pontuados destacados (sucessos); especiais em cor distinta */}
      <div className="flex flex-wrap gap-1.5 items-center">
        {dados.map((d, i) => {
          const base = ehMeu && com3D
            ? <Dice3D lados={d.lados} resultado={d.valor} rolando={animando} descartado={d.descartado} skin={minhaSkin} />
            : (
              <span className={`px-2 h-8 min-w-8 flex items-center justify-center rounded-lg border text-sm font-bold ${
                d.especial ? 'bg-harm/15 border-harm text-harm'
                  : d.sucesso ? 'bg-ok/15 border-ok text-ok'
                  : 'bg-void border-border text-ink-dim'
              }`}>{d.valor}</span>
            )
          return (
            <div key={i} className={`flex flex-col items-center gap-0.5 rounded-lg ${d.sucesso ? 'ring-1 ring-ok/70' : ''} ${d.especial ? 'ring-1 ring-harm/80' : ''}`}>
              {base}
              {d.especial && <span className="text-harm text-xs leading-none">{t('esp.')}</span>}
            </div>
          )
        })}
      </div>

      {/* Resumo do modo */}
      {desc && (
        <p className={`text-sm font-bold ${corTxt}`}>{desc.texto}</p>
      )}
      {desc?.textoFaixa && (
        <p className="text-accent-300 text-xs italic">"{desc.textoFaixa}"</p>
      )}
      {desc?.marcacao && (
        <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-lg border bg-harm/10 border-harm/60 text-harm">
          ⚡ {desc.marcacao.rotulo}{desc.marcacao.texto ? ` — ${desc.marcacao.texto}` : ''}
        </span>
      )}
    </div>
  )
}

function tempoRelativo(ts) {
  if (!ts) return ''
  const diff = Date.now() - new Date(ts).getTime()
  const seg = Math.floor(diff / 1000)
  if (seg < 10) return t('agora')
  if (seg < 60) return t('{n}s atrás', { n: seg })
  const min = Math.floor(seg / 60)
  if (min < 60) return t('{n}min atrás', { n: min })
  const h = Math.floor(min / 60)
  if (h < 24) return t('{n}h atrás', { n: h })
  return new Date(ts).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' })
}

function RolagemCard({ rolagem, animando, ehMeu, com3D, minhaSkin, nomeExibicao }) {
  const { autor_nome, rotulo, notacao, resultados, total, created_at } = rolagem
  const nome = nomeExibicao || autor_nome

  // 23.3 — modos de resolução (sucessos/roll_under/faixas) têm seu próprio card
  if (rolagem.modo && rolagem.modo !== 'soma' && rolagem.resultado_estruturado) {
    return <ResultadoModo rolagem={{ ...rolagem, _nome: nome }} animando={animando} ehMeu={ehMeu} com3D={com3D} minhaSkin={minhaSkin} />
  }
  const dados = resultados?.dados || []
  const mantidos = resultados?.mantidos || []
  const descartados = resultados?.descartados || []
  const modificador = resultados?.modificador || 0
  const percentual = resultados?.percentual // Fase 18.3
  const totalBase = resultados?.total_base
  const critico = !!rolagem.critico // F22.3 — crítico configurável
  const natural = naturalD20(dados) // F52 — 20/1 natural no d20
  // Aviso (turno, desafio, tempo passando…): sem dados nem notação, o "Total: 0" não diz nada
  const soAviso = dados.length === 0 && !notacao && !total
  const destaque = critico || natural === 'critico' ? 'critico' : natural === 'falha' ? 'falha' : null

  return (
    <div className={`border rounded-xl p-3 space-y-2 ${
      destaque === 'critico' ? `bg-dice-700/10 border-dice-500/60 ${animando ? 'rolagem-critica' : ''}`
        : destaque === 'falha' ? 'bg-harm/5 border-harm/40'
        : 'bg-raised/60 border-border'
    }`}>
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div className="flex items-baseline gap-2 flex-wrap min-w-0">
          <span className="text-accent-300 text-xs font-semibold shrink-0">{nome}</span>
          {rotulo && (
            <span className="text-ink text-sm font-medium">{rotulo}</span>
          )}
          <span className="text-ink-dim font-mono text-xs shrink-0">{notacao}</span>
          {/* sorteada no servidor: ninguém escolheu esse número (quem forjar pela API fica sem o selo) */}
          {destaque && (
            <span className={`text-xs font-bold uppercase tracking-wider shrink-0 ${destaque === 'critico' ? 'text-dice-400' : 'text-harm'}`}>
              {destaque === 'critico' ? (natural === 'critico' ? t('20 natural') : t('crítico')) : t('1 natural')}
            </span>
          )}
          {rolagem.verificada && (
            <span className="text-ok text-xs shrink-0 inline-flex items-center gap-1" title={t('Sorteada no servidor: ninguém escolheu esse número')}>
              <Ilustra nome="escudo" tamanho={12} /> {t('verificada')}
            </span>
          )}
        </div>
        <span className="text-ink-dim text-xs shrink-0">{tempoRelativo(created_at)}</span>
      </div>

      {!soAviso && <div className="flex flex-wrap gap-2 items-center">
        {ehMeu && com3D ? (
          // Minhas rolagens recentes: dado 3D com a minha skin
          dados.map((d, i) => (
            <div key={i} className="flex flex-col items-center gap-0.5">
              <Dice3D
                lados={d.lados}
                resultado={d.valor}
                rolando={animando}
                descartado={d.descartado}
                skin={minhaSkin}
              />
              {d.descartado && <span className="text-harm text-xs">{t('desc.')}</span>}
            </div>
          ))
        ) : (
          // Rolagens de outros (e as minhas antigas): só o resultado (valores em texto)
          dados.map((d, i) => (
            <span
              key={i}
              className={`px-2 h-8 flex items-center justify-center rounded-lg border text-sm font-bold ${
                d.descartado
                  ? 'bg-void border-border text-ink-dim line-through opacity-50'
                  : 'bg-void border-border text-ink'
              }`}
              title={`d${d.lados}`}
            >
              {d.valor}
            </span>
          ))
        )}
        <div className="flex items-baseline gap-1.5 ml-1">
          <span className="text-ink-dim text-xs">{t('Total:')}</span>
          <span className="text-2xl font-mono font-bold text-dice-400 leading-none">{total}</span>
        </div>
      </div>}

      {(mantidos.length > 1 || modificador !== 0) && (
        <p className="text-ink-dim text-xs">
          ({mantidos.join(' + ')}
          {modificador > 0 && ` + ${modificador}`}
          {modificador < 0 && ` − ${Math.abs(modificador)}`})
        </p>
      )}

      {percentual != null && percentual !== 0 && (
        <p className="text-dice-400 text-xs">
          {totalBase} → {percentual > 0 ? '+' : ''}{percentual}% → <span className="font-bold">{total}</span>
        </p>
      )}

      {descartados.length > 0 && (
        <p className="text-harm text-xs">{t('descartados: {lista}', { lista: descartados.join(', ') })}</p>
      )}
    </div>
  )
}

export default function FeedRolagens({ mesaId, onNovaRolagem, desde = null, ate = null, aoVivo = true }) {
  // Nome de canal único por instância: com o mesmo nome o supabase-js devolve o
  // canal já existente e o segundo `.on()` estoura (F34: Escudo + banner na mesma tela).
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { session } = useAuth()
  const { preferencias } = usePreferencias()
  const [rolagens, setRolagens] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [animandoId, setAnimandoId] = useState(null)
  const { membros } = useMembrosMesa(mesaId) // 16.6 — apelido da mesa no lugar do nome gravado
  const apelidos = Object.fromEntries(membros.filter(m => m.apelido).map(m => [m.usuario_id, m.apelido]))

  // FV.5b — ref sempre atualizada: o handler do Realtime é fechado uma vez por
  // (re)subscrição do canal, mas o mudo/volume de sons de ação pode mudar a
  // qualquer momento sem re-subscrever.
  const preferenciasRef = useRef(preferencias)
  useEffect(() => { preferenciasRef.current = preferencias }, [preferencias])

  useEffect(() => {
    if (!mesaId) return
    setLoading(true)

    let vivo = true
    function carregar(reconexao = false) {
      let query = supabase
        .from('rolagens')
        .select('*')
        .eq('mesa_id', mesaId)
      // Fase 13.5 — janela de tempo (log de uma sessão encerrada)
      if (desde) query = query.gte('created_at', desde)
      if (ate) query = query.lte('created_at', ate)

      query
        .order('created_at', { ascending: false })
        .limit(50)
        .then(({ data, error }) => {
          if (!vivo) return
          // falha ao reconectar não troca o feed que já está na tela por um erro
          if (error) { if (!reconexao) setErro(error.message) }
          else setRolagens(normalizarRolagens(data))
          setLoading(false)
        })
    }
    carregar()

    // Log histórico (sessão encerrada): estático, sem tempo real
    if (!aoVivo) return () => { vivo = false }

    let jaConectou = false

    const channel = supabase
      .channel(`feed-${mesaId}-${idCanal}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'rolagens',
          filter: `mesa_id=eq.${mesaId}`,
        },
        evento => {
          const payload = { new: normalizarRolagem(evento.new) }
          if (!payload.new) return
          setRolagens(prev => [payload.new, ...prev.filter(r => r.id !== payload.new.id).slice(0, 49)])
          if (payload.new.autor_id !== session?.user?.id) {
            setAnimandoId(payload.new.id)
            setTimeout(() => setAnimandoId(null), 1400)
            // F27 — se a bandeja vai mostrar (e soar) esta rolagem, sem aviso duplicado
            const naBandeja = bandejaSuportada
              && deveMostrar(preferenciasRef.current.dados_mesa, false)
              && payload.new.resultados?.dados?.length > 0
            if (!naBandeja) playDiceNotify()
            onNovaRolagem?.(payload.new)

            // FV.5b — som de ação: sincronizado com o pouso do dado (1400ms,
            // mesma janela da animação acima), não com o clique. Descarta
            // eventos de rajada de reconexão (>5s de idade) e respeita o mudo.
            const idadeMs = Date.now() - new Date(payload.new.created_at).getTime()
            if (idadeMs <= 5000) {
              // F35.3 — crítico com som enviado pelo usuário: toca o dele
              const p0 = preferenciasRef.current
              if (payload.new.critico && p0.som_critico_url && p0.som_acao_ativo !== false) {
                setTimeout(() => tocarSomProprio(p0.som_critico_url, { volume: p0.som_acao_volume ?? 0.6 }), 1400)
              }
              const som = payload.new.resultados?.som
              if (som) {
                setTimeout(() => {
                  const p = preferenciasRef.current
                  tocarSomAcao(som, { ativo: p.som_acao_ativo, volume: p.som_acao_volume })
                }, 1400)
              }
            }
          }
        }
      )
      .subscribe(status => {
        if (status !== 'SUBSCRIBED') return
        if (jaConectou) carregar(true) // RT-05: o Realtime não reenvia o que passou
        jaConectou = true
      })

    return () => { vivo = false; supabase.removeChannel(channel) }
  }, [mesaId, session?.user?.id, desde, ate, aoVivo])

  if (loading) {
    return (
      <div className="py-6 text-center text-ink-dim text-sm">
        {t('Carregando histórico...')}
      </div>
    )
  }

  if (erro) {
    return (
      <div className="py-4 px-3 bg-harm/10 border border-harm/50 rounded-xl text-harm text-sm">
        {erro}
      </div>
    )
  }

  if (rolagens.length === 0) {
    return (
      <div className="py-10 text-center border border-dashed border-border rounded-2xl">
        <Ilustra nome="d20" tamanho={56} className="mx-auto mb-2" />
        <p className="text-ink-dim text-sm">{t('Nenhuma rolagem ainda.')}</p>
        <p className="text-ink-dim text-xs mt-1">
          {t('As rolagens aparecem aqui em tempo real para todos na mesa.')}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-ink-dim text-xs">{tn(rolagens.length, '{n} rolagem', '{n} rolagens')}</span>
        <button
          type="button"
          onClick={() => setRolagens([])}
          className="text-xs text-ink-dim hover:text-ink transition-colors px-1 py-1 min-h-[24px]"
        >
          {t('Limpar visualização')}
        </button>
      </div>
      <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
        {rolagens.map((r, i) => (
          <ErrorBoundary key={r.id} fallback={null}>
            <RolagemCard
              rolagem={r}
              animando={animandoId === r.id}
              ehMeu={r.autor_id === session?.user?.id}
              com3D={i < CARTAS_3D}
              minhaSkin={preferencias.dado_skin}
              nomeExibicao={apelidos[r.autor_id]}
            />
          </ErrorBoundary>
        ))}
      </div>
    </div>
  )
}
