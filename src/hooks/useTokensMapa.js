import { useState, useEffect, useCallback, useRef, useId } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { caminhoNoBucket, redimensionarImagem, extensaoDe } from '../lib/imageUtils'
import { enviarArquivo } from '../lib/enviarArquivo'
import { ouvirMapa, idValido, pontoValido } from '../lib/canalMapa'

const INTERVALO_ARRASTE_MS = 150 // ~7 posições/s; quem recebe desliza entre elas (CamadaTokens)
const VIDA_ARRASTE_MS = 10_000 // quem caiu no meio do arraste não deixa o token fora do lugar

/**
 * Fase 26.2 — tokens de uma cena.
 *
 * Estado persistente vem do banco (postgres_changes). O arraste em andamento é
 * EFÊMERO: vai por broadcast (`token_arraste`, canal de `lib/canalMapa.js`) e nunca
 * ao banco; só a posição final é gravada, e depois anunciada (`token_soltou`).
 * Token oculto não transmite posição, nem cena que os jogadores ainda não veem (`ativa`).
 *
 * O RLS esconde tokens ocultos do jogador — e com isso também o evento de
 * UPDATE que os oculta. Quem oculta avisa por broadcast `tokens_recarregar`.
 * DELETE chega a todos (o Realtime não aplica RLS em DELETE).
 */
export function useTokensMapa(mapaId, mesaId, ativa) {
  // Nome de canal único por instância: com o mesmo nome o supabase-js devolve o
  // canal já existente e o segundo `.on()` estoura (F34: Escudo + banner na mesma tela).
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { session } = useAuth()
  const [tokens, setTokens] = useState([])
  const [remotos, setRemotos] = useState({}) // id → {x, y} arrastado por outra pessoa agora
  const canalRef = useRef(null)
  const ultimoEnvioRef = useRef(0)
  const tokensRef = useRef(tokens)
  useEffect(() => { tokensRef.current = tokens }, [tokens])

  const fetchAll = useCallback(async () => {
    if (!mapaId) { setTokens([]); return }
    const { data, error } = await supabase
      .from('tokens_mapa')
      .select('*')
      .eq('mapa_id', mapaId)
      .order('created_at', { ascending: true })
    if (!error) setTokens(data || [])
  }, [mapaId])

  useEffect(() => { fetchAll() }, [fetchAll])

  useEffect(() => {
    if (!mapaId) return
    let jaConectou = false
    const upsert = row => setTokens(prev => (
      prev.some(t => t.id === row.id) ? prev.map(t => (t.id === row.id ? row : t)) : [...prev, row]
    ))
    const esquecerRemoto = id => setRemotos(prev => {
      if (!(id in prev)) return prev
      const novo = { ...prev }
      delete novo[id]
      return novo
    })
    const filtro = { schema: 'public', table: 'tokens_mapa', filter: `mapa_id=eq.${mapaId}` }
    const canal = supabase
      .channel(`tokens-${mapaId}-${idCanal}`)
      .on('postgres_changes', { event: 'INSERT', ...filtro }, p => upsert(p.new))
      .on('postgres_changes', { event: 'UPDATE', ...filtro }, p => { upsert(p.new); esquecerRemoto(p.new.id) })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'tokens_mapa' }, p => {
        // DELETE não aceita filtro (chega o do site inteiro): id de fora não mexe em nada.
        // Fica a assinatura porque apagar a ficha leva o token junto pelo CASCADE.
        setTokens(prev => (prev.some(t => t.id === p.old?.id) ? prev.filter(t => t.id !== p.old.id) : prev))
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          if (jaConectou) fetchAll()
          jaConectou = true
        }
      })
    // Só vale o que é desta cena, de token que eu conheço e com números de verdade
    const daCena = p => p.mapa === mapaId && idValido(p.id) && pontoValido(p) && tokensRef.current.some(t => t.id === p.id)
    const avisos = mesaId && ouvirMapa(mesaId, {
      token_arraste: p => {
        if (!daCena(p)) return
        const remoto = { x: p.x, y: p.y }
        setRemotos(prev => ({ ...prev, [p.id]: remoto }))
        setTimeout(() => setRemotos(prev => {
          if (prev[p.id] !== remoto) return prev // chegou posição mais nova
          const { [p.id]: _, ...resto } = prev
          return resto
        }), VIDA_ARRASTE_MS)
      },
      token_soltou: p => {
        if (!daCena(p)) return
        esquecerRemoto(p.id)
        setTokens(prev => prev.map(t => (t.id === p.id ? { ...t, x: p.x, y: p.y } : t)))
      },
      tokens_recarregar: p => { if (p.mapa === mapaId) fetchAll() },
    })
    canalRef.current = avisos
    return () => {
      canalRef.current = null
      avisos?.parar()
      supabase.removeChannel(canal)
      setRemotos({})
    }
  }, [mapaId, mesaId, idCanal, fetchAll])

  const enviar = (event, payload) => canalRef.current?.enviar(event, { mapa: mapaId, ...payload })
  const oculto = id => !!tokens.find(t => t.id === id)?.oculto
  // posição de token escondido ou de cena em preparo não sai do meu navegador
  const anunciar = (event, id, x, y) => { if (ativa && !oculto(id)) enviar(event, { id, x, y }) }

  /** Posição durante o arraste — só broadcast, limitado a ~7/s. */
  function arrastar(id, x, y) {
    const agora = Date.now()
    if (agora - ultimoEnvioRef.current < INTERVALO_ARRASTE_MS) return
    ultimoEnvioRef.current = agora
    anunciar('token_arraste', id, x, y)
  }

  /** Grava a posição final. Sem permissão (RLS → 0 linhas) volta ao lugar. */
  async function mover(id, x, y) {
    const anterior = tokens.find(t => t.id === id)
    setTokens(prev => prev.map(t => (t.id === id ? { ...t, x, y } : t)))
    const { data, error } = await supabase.from('tokens_mapa').update({ x, y }).eq('id', id).select('id')
    if (error || !data?.length) {
      if (anterior) {
        setTokens(prev => prev.map(t => (t.id === id ? { ...t, x: anterior.x, y: anterior.y } : t)))
        anunciar('token_soltou', id, anterior.x, anterior.y)
      }
      return false
    }
    anunciar('token_soltou', id, x, y)
    return true
  }

  async function adicionar(lista) {
    if (!mapaId || !lista?.length) return []
    const { data, error } = await supabase
      .from('tokens_mapa')
      .insert(lista.map(t => ({ ...t, mapa_id: mapaId })))
      .select()
    if (error) throw error
    setTokens(prev => [...prev, ...(data || []).filter(n => !prev.some(t => t.id === n.id))])
    return data
  }

  async function atualizar(id, patch) {
    setTokens(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)))
    const { error } = await supabase.from('tokens_mapa').update(patch).eq('id', id)
    if (error) { await fetchAll(); throw error }
    if ('oculto' in patch) enviar('tokens_recarregar', {})
  }

  async function remover(id) {
    const token = tokens.find(t => t.id === id)
    setTokens(prev => prev.filter(t => t.id !== id))
    const { error } = await supabase.from('tokens_mapa').delete().eq('id', id)
    if (error) { await fetchAll(); throw error }
    // Imagem enviada para token avulso (26.2) não fica órfã no Storage.
    // Imagem de ficha não é tocada: só a pasta /tokens/.
    const path = token?.imagem_url ? caminhoNoBucket(token.imagem_url) : null
    if (path?.includes('/tokens/')) {
      try { await supabase.storage.from('fichas-imagens').remove([path]) } catch { /* best-effort */ }
    }
  }

  /** Imagem de token avulso: ≤ 512 px, sempre recomprimida. Devolve a URL pública. */
  async function enviarImagem(arquivo) {
    const comprimida = await redimensionarImagem(arquivo, 512, true)
    const path = `${session.user.id}/tokens/${mesaId}/${Date.now()}.${extensaoDe(comprimida)}`
    return enviarArquivo('fichas-imagens', path, comprimida)
  }

  return { tokens, remotos, arrastar, mover, adicionar, atualizar, remover, enviarImagem }
}
