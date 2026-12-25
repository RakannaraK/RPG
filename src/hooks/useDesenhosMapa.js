import { useState, useEffect, useCallback, useRef, useId } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { ouvirMapa, idValido, pontoValido, corValida } from '../lib/canalMapa'
import { t } from '../i18n'

const CORES_USUARIO = ['#A78BFA', '#60A5FA', '#34D399', '#FBBF24', '#FB7185', '#22D3EE', '#818CF8', '#2DD4BF']
const INTERVALO_REGUA_MS = 150
const MAX_REMOTOS = 20 // teto de réguas/pings vindos de fora (protege contra enxurrada)
const MAX_IDS_APAGADOS = 2000
const VIDA_PING_MS = 2000
const VIDA_REGUA_REMOTA_MS = 3000

/** Cor fixa por pessoa (régua e ping), a partir do id. */
export function corDoUsuario(id) {
  let h = 0
  for (let i = 0; i < (id || '').length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return CORES_USUARIO[h % CORES_USUARIO.length]
}

/**
 * Fase 26.4 — desenhos da cena (banco) + régua e ping (só broadcast, nada gravado).
 * O RLS decide quem desenha/apaga; aqui só refletimos o resultado.
 * Régua e ping de cena que os jogadores ainda não veem (`ativa` falso) não saem daqui.
 */
export function useDesenhosMapa(mapaId, mesaId, ativa) {
  // Nome de canal único por instância: com o mesmo nome o supabase-js devolve o
  // canal já existente e o segundo `.on()` estoura (F34: Escudo + banner na mesma tela).
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { session } = useAuth()
  const meuId = session?.user?.id
  const [desenhos, setDesenhos] = useState([])
  const [reguas, setReguas] = useState({}) // autorId → { a, b, cor }
  const [pings, setPings] = useState([])   // { id, x, y, cor }
  const canalRef = useRef(null)
  const ultimoEnvioRef = useRef(0)

  const fetchAll = useCallback(async () => {
    if (!mapaId) { setDesenhos([]); return }
    const { data, error } = await supabase
      .from('desenhos_mapa')
      .select('*')
      .eq('mapa_id', mapaId)
      .order('created_at', { ascending: true })
    if (!error) setDesenhos(data || [])
  }, [mapaId])

  useEffect(() => { fetchAll() }, [fetchAll])

  const mostrarPing = useCallback((x, y, cor) => {
    const id = crypto.randomUUID()
    setPings(prev => [...prev.slice(1 - MAX_REMOTOS), { id, x, y, cor }])
    setTimeout(() => setPings(prev => prev.filter(p => p.id !== id)), VIDA_PING_MS)
  }, [])

  useEffect(() => {
    if (!mapaId) return
    let jaConectou = false
    const tirarRegua = autor => setReguas(prev => {
      if (!(autor in prev)) return prev
      const novo = { ...prev }
      delete novo[autor]
      return novo
    })
    const canal = supabase
      .channel(`desenhos-${mapaId}-${idCanal}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'desenhos_mapa', filter: `mapa_id=eq.${mapaId}` }, p => {
        setDesenhos(prev => (prev.some(d => d.id === p.new.id) ? prev : [...prev, p.new]))
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          if (jaConectou) fetchAll()
          jaConectou = true
        }
      })
    const avisos = mesaId && ouvirMapa(mesaId, {
      regua: ({ mapa, autor, a, b, cor }) => {
        if (mapa !== mapaId || !idValido(autor) || autor === meuId || !pontoValido(a) || !pontoValido(b) || !corValida(cor)) return
        const marca = crypto.randomUUID()
        setReguas(prev => (prev[autor] || Object.keys(prev).length < MAX_REMOTOS ? { ...prev, [autor]: { a, b, cor, marca } } : prev))
        // Régua de quem caiu da conexão não fica presa na tela
        setTimeout(() => setReguas(prev => {
          if (prev[autor]?.marca !== marca) return prev
          const novo = { ...prev }
          delete novo[autor]
          return novo
        }), VIDA_REGUA_REMOTA_MS)
      },
      regua_fim: ({ mapa, autor }) => { if (mapa === mapaId && idValido(autor)) tirarRegua(autor) },
      ping: ({ mapa, x, y, cor }) => {
        if (mapa === mapaId && pontoValido({ x, y }) && corValida(cor)) mostrarPing(x, y, cor)
      },
      // DELETE não aceita filtro (cada traço iria para o site inteiro): quem apaga avisa
      desenhos_apagados: ({ mapa, ids }) => {
        if (mapa !== mapaId || !Array.isArray(ids) || ids.length > MAX_IDS_APAGADOS) return
        const fora = new Set(ids.filter(idValido))
        setDesenhos(prev => prev.filter(d => !fora.has(d.id)))
      },
    })
    canalRef.current = avisos
    return () => {
      canalRef.current = null
      avisos?.parar()
      supabase.removeChannel(canal)
      setReguas({})
    }
  }, [mapaId, mesaId, meuId, idCanal, fetchAll, mostrarPing])

  const enviar = (event, payload) => canalRef.current?.enviar(event, { mapa: mapaId, ...payload })
  const avisarApagados = linhas => {
    if (linhas?.length) enviar('desenhos_apagados', { ids: linhas.map(d => d.id) })
  }
  const minhaCor = corDoUsuario(meuId)

  async function desenhar({ forma, pontos, cor, espessura }) {
    const { data, error } = await supabase
      .from('desenhos_mapa')
      .insert({ mapa_id: mapaId, forma, pontos, cor, espessura })
      .select()
      .single()
    if (error) throw error
    setDesenhos(prev => (prev.some(d => d.id === data.id) ? prev : [...prev, data]))
  }

  async function apagar(id) {
    const { data, error } = await supabase.from('desenhos_mapa').delete().eq('id', id).select('id')
    if (error) throw error
    if (!data?.length) throw new Error(t('Você só pode apagar os seus desenhos.'))
    setDesenhos(prev => prev.filter(d => d.id !== id))
    avisarApagados(data)
  }

  /** Apaga os meus desenhos da cena (ou todos, se `todos` e o RLS deixar). */
  async function limpar(todos = false) {
    let q = supabase.from('desenhos_mapa').delete().eq('mapa_id', mapaId)
    if (!todos) q = q.eq('autor_id', meuId)
    const { data, error } = await q.select('id')
    if (error) throw error
    avisarApagados(data)
    await fetchAll()
  }

  function medir(a, b) {
    setReguas(prev => ({ ...prev, [meuId]: { a, b, cor: minhaCor } }))
    const agora = Date.now()
    if (agora - ultimoEnvioRef.current < INTERVALO_REGUA_MS) return
    ultimoEnvioRef.current = agora
    if (ativa) enviar('regua', { autor: meuId, a, b, cor: minhaCor })
  }

  function encerrarRegua() {
    setReguas(prev => {
      const novo = { ...prev }
      delete novo[meuId]
      return novo
    })
    if (ativa) enviar('regua_fim', { autor: meuId })
  }

  function pingar(x, y) {
    mostrarPing(x, y, minhaCor)
    if (ativa) enviar('ping', { x, y, cor: minhaCor })
  }

  return { desenhos, reguas, pings, meuId, desenhar, apagar, limpar, medir, encerrarRegua, pingar }
}
