import { useState, useEffect, useCallback, useRef, useId } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { caminhoNoBucket, redimensionarImagem, lerDimensoes, extensaoDe } from '../lib/imageUtils'
import { enviarArquivo } from '../lib/enviarArquivo'
import { ouvirMapa } from '../lib/canalMapa'
import { t } from '../i18n'

const BUCKET = 'fichas-imagens'
const MAX_LADO = 4096
const MAX_BYTES = 10 * 1024 * 1024
const LADO_MINI = 160
const MAX_MINI = 300 * 1024
// `<imagem>.mini.webp` (o nome não muda quando o navegador só gera JPEG; o contentType vale)
export const caminhoDaMini = path => `${path}.mini.webp`

async function removerArquivo(path) {
  if (!path) return
  try { await supabase.storage.from(BUCKET).remove([path, caminhoDaMini(path)]) } catch { /* best-effort (política de DELETE) */ }
}

/**
 * Fase 26.1 — cenas (mapas) de uma mesa.
 *
 * O RLS decide o que chega: gestor recebe todas as cenas; jogador, só a ATIVA.
 * Mudanças que o RLS esconde do jogador (cena desativada ou apagada) não geram
 * evento de banco para ele — por isso o gestor avisa por broadcast `recarregar`.
 *
 * Falha de carga (tabela ainda não criada) vira `indisponivel`: a página mostra
 * o aviso do SQL e o resto do app segue igual.
 */
export function useMapas(mesaId) {
  // Nome de canal único por instância: com o mesmo nome o supabase-js devolve o
  // canal já existente e o segundo `.on()` estoura (F34: Escudo + banner na mesma tela).
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { session } = useAuth()
  const [mapas, setMapas] = useState([])
  const [loading, setLoading] = useState(true)
  const [indisponivel, setIndisponivel] = useState(false)
  const canalRef = useRef(null)
  const idsRef = useRef(new Set())
  const gravadasRef = useRef({}) // cena → hora da minha última gravação
  useEffect(() => { idsRef.current = new Set(mapas.map(m => m.id)) }, [mapas])

  const fetchAll = useCallback(async () => {
    if (!mesaId) return
    try {
      const { data, error } = await supabase
        .from('mapas')
        .select('*')
        .eq('mesa_id', mesaId)
        .order('ordem', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      setMapas(data || [])
      setIndisponivel(false)
    } catch {
      setMapas([])
      setIndisponivel(true)
    } finally {
      setLoading(false)
    }
  }, [mesaId])

  useEffect(() => { fetchAll() }, [fetchAll])

  // Realtime + broadcast; reconexão re-sincroniza.
  useEffect(() => {
    if (!mesaId) return
    let jaConectou = false
    let espera
    const canal = supabase
      .channel(`mapas-${mesaId}-${idCanal}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mapas', filter: `mesa_id=eq.${mesaId}` }, p => {
        // UPDATE de cena conhecida já traz a linha: mescla (coluna grande que não mudou pode não vir).
        // Evento truncado (> 1 MB) chega com `errors`: aí busca.
        if (p.eventType !== 'UPDATE' || p.errors?.length || !idsRef.current.has(p.new.id)) fetchAll()
        else if (Date.now() - (gravadasRef.current[p.new.id] || 0) < 5000) {
          // Eco da minha gravação: pode chegar depois da seguinte, e mesclar voltaria a névoa
          // um traço atrás. A tela já tem o que gravei; busca uma vez quando eu parar.
          clearTimeout(espera)
          espera = setTimeout(fetchAll, 2000)
        } else setMapas(prev => prev.map(m => (m.id === p.new.id ? { ...m, ...p.new } : m)))
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          if (jaConectou) fetchAll()
          jaConectou = true
        }
      })
    const aviso = ouvirMapa(mesaId, { mapas_recarregar: () => fetchAll() })
    canalRef.current = aviso
    return () => {
      clearTimeout(espera)
      canalRef.current = null
      aviso.parar()
      supabase.removeChannel(canal)
    }
  }, [mesaId, idCanal, fetchAll])

  const avisar = () => canalRef.current?.enviar('mapas_recarregar', {})

  /** Envia a imagem (sempre recomprimida, ≤ 4096 px, ≤ 10 MB) e cria a cena. */
  async function criar({ nome, arquivo }) {
    const comprimida = await redimensionarImagem(arquivo, MAX_LADO, true)
    if (comprimida.size > MAX_BYTES) {
      throw new Error(t('A imagem passa de 10 MB mesmo comprimida. Use uma imagem menor.'))
    }
    const { largura, altura } = await lerDimensoes(comprimida)
    const path = `${session.user.id}/mapas/${mesaId}/${Date.now()}.${extensaoDe(comprimida)}`

    const url = await enviarArquivo(BUCKET, path, comprimida)
    try {
      // miniatura do painel de cenas; sem ela o painel usa a original
      const mini = await redimensionarImagem(comprimida, LADO_MINI, true)
      if (mini.size <= MAX_MINI) await enviarArquivo(BUCKET, caminhoDaMini(path), mini)
    } catch { /* best-effort */ }

    const { data, error } = await supabase
      .from('mapas')
      .insert({
        mesa_id: mesaId,
        nome: (nome || '').trim() || arquivo.name.replace(/\.[^.]+$/, ''),
        imagem_url: url,
        imagem_path: path,
        largura,
        altura,
        ordem: mapas.length,
      })
      .select()
      .single()
    if (error) {
      await removerArquivo(path)
      throw error
    }
    setMapas(prev => [...prev, data])
    return data
  }

  /** Mostra a cena aos jogadores (null = nenhuma). Uma ativa por mesa (índice único). */
  async function ativar(mapaId) {
    const { error: e1 } = await supabase.from('mapas').update({ ativo: false }).eq('mesa_id', mesaId).eq('ativo', true)
    if (e1) throw e1
    if (mapaId) {
      const { error: e2 } = await supabase.from('mapas').update({ ativo: true }).eq('id', mapaId)
      if (e2) throw e2
    }
    setMapas(prev => prev.map(m => ({ ...m, ativo: m.id === mapaId })))
    avisar()
  }

  async function atualizar(id, patch) {
    gravadasRef.current[id] = Date.now()
    const { error } = await supabase.from('mapas').update(patch).eq('id', id)
    if (error) throw error
    gravadasRef.current[id] = Date.now()
    setMapas(prev => prev.map(m => (m.id === id ? { ...m, ...patch } : m)))
  }

  async function remover(mapa) {
    // Imagens de tokens avulsos somem junto (o CASCADE apaga as linhas, não os arquivos)
    const { data: tokens } = await supabase.from('tokens_mapa').select('imagem_url').eq('mapa_id', mapa.id)
    const imagensTokens = (tokens || [])
      .map(tk => (tk.imagem_url ? caminhoNoBucket(tk.imagem_url) : null))
      .filter(p => p?.includes('/tokens/'))

    const { error } = await supabase.from('mapas').delete().eq('id', mapa.id)
    if (error) throw error
    setMapas(prev => prev.filter(m => m.id !== mapa.id))
    await removerArquivo(mapa.imagem_path)
    for (const p of imagensTokens) await removerArquivo(p)
    avisar()
  }

  return {
    mapas,
    ativo: mapas.find(m => m.ativo) || null,
    loading, indisponivel,
    criar, ativar, atualizar, remover,
    refetch: fetchAll,
  }
}
