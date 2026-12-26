import { useState, useEffect, useCallback, useId, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { t } from '../i18n'

/** F31: `tipo` separa personagens do bestiário (criaturas). */
export function useFichas(mesaId, tipo = 'personagem') {
  const [fichas, setFichas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchFichas = useCallback(async () => {
    if (!mesaId) return
    setLoading(true)
    setError(null)
    try {
      const { data, error: err } = await supabase
        .from('fichas')
        .select('id, nome_personagem, raca, classe, nivel, hp_atual, hp_maximo, imagem_url, created_at, pasta, privada, editores, dono_id, tipo_ficha, ameaca, especie, som_preset, origem_id, dono:dono_id (id, username)')
        .eq('mesa_id', mesaId)
        .eq('tipo_ficha', tipo)
        .order('created_at', { ascending: true })
      if (err) throw err
      setFichas(data || [])
    } catch (err) {
      setError(err.message || t('Erro ao carregar fichas.'))
    } finally {
      setLoading(false)
    }
  }, [mesaId, tipo])

  useEffect(() => { fetchFichas() }, [fetchFichas])

  return { fichas, loading, error, refetch: fetchFichas }
}

/** O aviso do banco traz algo diferente do que está na tela? As datas mudam sozinhas e não contam. */
export const mudouDeFora = (naTela, nova) => Object.keys(nova).some(k =>
  k !== 'updated_at' && k !== 'created_at' && JSON.stringify(nova[k]) !== JSON.stringify(naTela[k]))

export function useFicha(fichaId) {
  const [ficha, setFicha] = useState(null)
  const [valoresAtributos, setValoresAtributos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const naTela = useRef(null)
  const leituras = useRef({ pedidas: 0, mostrada: 0 })

  // `naVolta`: releitura ao voltar para a aba. Se falhar (rede ainda voltando), a
  // ficha continua na tela em vez de virar mensagem de erro.
  const fetchFicha = useCallback(async (naVolta = false) => {
    if (!fichaId) return
    const vez = ++leituras.current.pedidas
    setLoading(true)
    setError(null)
    try {
      const { data: fichaData, error: fichaErr } = await supabase
        .from('fichas')
        .select('*')
        .eq('id', fichaId)
        .maybeSingle()
      if (fichaErr) throw fichaErr
      // RLS: quem não é membro da mesa não recebe a ficha
      if (!fichaData) throw new Error(t('Ficha não encontrada ou você não tem acesso a ela.'))

      const { data: valoresData, error: valoresErr } = await supabase
        .from('valores_atributos')
        .select('id, valor, dados_rolados, updated_at, atributo:atributo_id (id, nome, descricao, ordem, regra_rolagem)')
        .eq('ficha_id', fichaId)
      if (valoresErr) throw valoresErr

      const sorted = (valoresData || []).sort(
        (a, b) => (a.atributo?.ordem || 0) - (b.atributo?.ordem || 0)
      )

      // resposta atrasada não passa por cima de uma leitura mais nova
      if (vez < leituras.current.mostrada) return
      leituras.current.mostrada = vez
      naTela.current = fichaData
      setFicha(fichaData)
      setValoresAtributos(sorted)
    } catch (err) {
      if (naVolta !== true) setError(err.message || t('Erro ao carregar ficha.'))
    } finally {
      setLoading(false)
    }
  }, [fichaId])

  useEffect(() => { fetchFicha() }, [fetchFicha])

  // F73 — dano da sessão e edição de outra pessoa aparecem com a ficha aberta. O aviso só diz
  // "olhe de novo": o valor vem do banco. Assim o eco atrasado do próprio clique não devolve um
  // valor velho, e a gravação que esta tela já releu não custa outra consulta.
  useEffect(() => {
    if (!fichaId) return
    let timer = null
    let aviso = {}
    let relerJa = false
    let jaConectou = false
    const conferir = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (naTela.current && (relerJa || mudouDeFora(naTela.current, aviso))) fetchFicha(true)
        aviso = {}
        relerJa = false
      }, 400)
    }
    const canal = supabase
      .channel(`ficha-${fichaId}-${idCanal}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fichas', filter: `id=eq.${fichaId}` }, evento => {
        // coluna grande que não mudou não vem no aviso, e aviso grande demais vem vazio, com `errors`
        aviso = { ...aviso, ...evento.new }
        if (evento.errors?.length) relerJa = true
        conferir()
      })
      .subscribe(status => {
        if (status !== 'SUBSCRIBED') return
        if (jaConectou) { relerJa = true; conferir() } // o que mudou enquanto a conexão caiu não chega mais
        jaConectou = true
      })
    return () => { clearTimeout(timer); supabase.removeChannel(canal) }
  }, [fichaId, idCanal, fetchFicha])

  return { ficha, valoresAtributos, loading, error, refetch: fetchFicha }
}

export function useCreateFicha() {
  const [loading, setLoading] = useState(false)

  async function createFicha({ mesaId, sistemaId, donoId, infoBasica, valoresAtributos = [], extras = {} }) {
    setLoading(true)
    try {
      const { data: fichaData, error: fichaErr } = await supabase
        .from('fichas')
        .insert({
          mesa_id: mesaId,
          sistema_id: sistemaId || null,
          dono_id: donoId,
          nome_personagem: infoBasica.nome_personagem,
          raca: infoBasica.raca || null,
          classe: infoBasica.classe || null,
          raca_id: infoBasica.raca_id || null,
          classe_id: infoBasica.classe_id || null,
          nivel: infoBasica.nivel || 1,
          hp_atual: infoBasica.hp_maximo ? Number(infoBasica.hp_maximo) : null,
          hp_maximo: infoBasica.hp_maximo ? Number(infoBasica.hp_maximo) : null,
          notas: '',
          ...extras, // F31: tipo_ficha, privada, especie, ameaca…
        })
        .select()
        .single()
      if (fichaErr) throw fichaErr

      if (valoresAtributos.length > 0) {
        const { error: valoresErr } = await supabase
          .from('valores_atributos')
          .insert(
            valoresAtributos.map(v => ({
              ficha_id: fichaData.id,
              atributo_id: v.atributo_id,
              valor: v.valor,
              dados_rolados: v.dados_rolados || null,
            }))
          )
        if (valoresErr) throw valoresErr
      }

      return fichaData
    } finally {
      setLoading(false)
    }
  }

  return { createFicha, loading }
}

export function useUpdateFicha() {
  const [loading, setLoading] = useState(false)

  async function updateFicha(fichaId, updates) {
    setLoading(true)
    try {
      const { error: err } = await supabase
        .from('fichas')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', fichaId)
      if (err) throw err
    } finally {
      setLoading(false)
    }
  }

  async function updateValorAtributo(fichaId, atributoId, valor, dadosRolados) {
    setLoading(true)
    try {
      const { error: err } = await supabase
        .from('valores_atributos')
        .upsert(
          {
            ficha_id: fichaId,
            atributo_id: atributoId,
            valor,
            dados_rolados: dadosRolados || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'ficha_id,atributo_id' }
        )
      if (err) throw err
    } finally {
      setLoading(false)
    }
  }

  return { updateFicha, updateValorAtributo, loading }
}
