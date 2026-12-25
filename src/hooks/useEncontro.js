import { useState, useEffect, useCallback, useRef, useId } from 'react'
import { planejarTroca } from '../lib/combateAvancado'
import { aplicarEvento, aplicarEventoCombate, ordenarCombatentes } from '../lib/linhasFicha'
import { supabase } from '../lib/supabase'
import { t } from '../i18n'

const COMBATE_VAZIO = { combatentes: [], condicoes: [] }

/**
 * Fase 14 — encontro de combate dentro de uma sessão.
 *
 * Carrega o encontro ATIVO da sessão (um por vez) + seus combatentes e condições
 * ativas, e expõe as ações de combate. Estado de turno/rodada vive em `encontros`
 * e propaga via Realtime (todos veem o mesmo turno). F72: o evento já traz a linha
 * que mudou, então ele é aplicado direto; só a reconexão consulta tudo de novo.
 *
 * Sub-fases: 14.1 criar/combatentes · 14.2 iniciativa · 14.3 turnos ·
 * 14.4 condições · 14.5 HP/dano.
 */
export function useEncontro(sessaoId, mesaId) {
  // Nome de canal único por instância: com o mesmo nome o supabase-js devolve o
  // canal já existente e o segundo `.on()` estoura (F34: Escudo + banner na mesma tela).
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [encontro, setEncontro] = useState(null)
  const [combate, setCombate] = useState(COMBATE_VAZIO)
  const { combatentes, condicoes } = combate
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [conectado, setConectado] = useState(false)

  const encontroId = encontro?.id || null
  const encontroIdRef = useRef(null)
  const nascidoRef = useRef(null)       // encontro que começou com esta tela já aberta
  const timerRef = useRef(null)
  // Resposta de pedido velho não passa por cima da de um novo, e o evento que chega
  // durante uma carga é reaplicado sobre a resposta dela.
  const pedidoRef = useRef(0)
  const pedidoCombateRef = useRef(0)
  const cargasNoArRef = useRef(new Set()) // uma lista de eventos recebidos por carga

  const anotar = useCallback(evento => cargasNoArRef.current.forEach(lista => lista.push(evento)), [])

  /** Troca o encontro aberto (ou null) e descarta a carga que ainda estiver no ar. */
  const abrirEncontro = useCallback(enc => {
    pedidoRef.current++
    if ((enc?.id || null) !== encontroIdRef.current) setCombate(COMBATE_VAZIO)
    encontroIdRef.current = enc?.id || null
    setEncontro(enc)
  }, [])

  const carregarCombatentes = useCallback(async (id) => {
    const meu = ++pedidoCombateRef.current
    const chegando = []
    cargasNoArRef.current.add(chegando)
    try {
      const { data: combData, error: err } = await supabase.from('combatentes').select('*').eq('encontro_id', id)
      if (err) return // falhou: fica o que já estava na tela
      let condData = []
      if (combData.length > 0) {
        const resp = await supabase.from('condicoes_ativas').select('*').in('combatente_id', combData.map(c => c.id))
        condData = resp.data || []
      }
      if (meu !== pedidoCombateRef.current || id !== encontroIdRef.current) return
      setCombate(chegando.reduce(
        (c, evento) => aplicarEventoCombate(c, evento, id),
        { combatentes: ordenarCombatentes(combData), condicoes: condData }
      ))
    } finally {
      cargasNoArRef.current.delete(chegando)
    }
  }, [])

  // Não volta a ligar `loading`: recarga de fundo não pisca a tela.
  const carregar = useCallback(async () => {
    if (!sessaoId) return
    const meu = ++pedidoRef.current
    const chegando = []
    cargasNoArRef.current.add(chegando)
    try {
      const { data, error: err } = await supabase
        .from('encontros')
        .select('*')
        .eq('sessao_id', sessaoId)
        .eq('ativo', true)
        .order('created_at', { ascending: false })
        .limit(1)
      if (meu !== pedidoRef.current) return
      if (err) throw err
      const enc = chegando
        .filter(evento => evento.table === 'encontros' && evento.eventType === 'UPDATE')
        .reduce((linhas, evento) => aplicarEvento(linhas, evento), data || [])[0] || null
      setError('')
      abrirEncontro(enc)
      if (enc) await carregarCombatentes(enc.id)
    } catch (err) {
      setError(err.message || t('Erro ao carregar combate.'))
    } finally {
      cargasNoArRef.current.delete(chegando)
      setLoading(false)
    }
  }, [sessaoId, abrirEncontro, carregarCombatentes])

  // Os dois canais caem e voltam juntos: uma recarga só para os dois.
  const recarregarEmBreve = useCallback(() => {
    timerRef.current ??= setTimeout(() => { timerRef.current = null; carregar() }, 250)
  }, [carregar])

  useEffect(() => { carregar() }, [carregar])

  // Realtime — o encontro da sessão (começou, virou o turno, acabou)
  useEffect(() => {
    if (!sessaoId) return
    let vivo = true
    let jaConectou = false
    const channel = supabase
      .channel(`encontro-sessao-${sessaoId}-${idCanal}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'encontros', filter: `sessao_id=eq.${sessaoId}` }, evento => {
        if (!vivo) return
        // DELETE pode vir de qualquer mesa do site: só o do encontro aberto interessa
        if (evento.eventType === 'DELETE' && evento.old?.id !== encontroIdRef.current) return
        anotar(evento)
        if (evento.eventType === 'INSERT') nascidoRef.current = evento.new?.id
        // Mudança de turno/rodada: atualiza só o encontro sem recarregar tudo
        if (evento.new?.id && evento.new.id === encontroIdRef.current) {
          setEncontro(prev => (prev ? { ...prev, ...evento.new } : evento.new))
          if (evento.new.ativo === false) carregar()
        } else {
          carregar()
        }
      })
      .subscribe(status => {
        if (!vivo) return
        setConectado(status === 'SUBSCRIBED')
        if (status !== 'SUBSCRIBED') return
        if (jaConectou) recarregarEmBreve()
        jaConectou = true
      })
    return () => {
      vivo = false
      clearTimeout(timerRef.current)
      timerRef.current = null
      supabase.removeChannel(channel)
    }
  }, [sessaoId, idCanal, anotar, carregar, recarregarEmBreve])

  // Realtime — combatentes e condições do encontro aberto. DELETE não aceita filtro
  // no Realtime e só traz o id: vem em assinatura própria e o que não é daqui é ignorado.
  useEffect(() => {
    if (!encontroId) return
    let vivo = true
    let jaConectou = false
    const receber = evento => {
      if (encontroId !== encontroIdRef.current) return // o combate já foi trocado
      anotar(evento)
      setCombate(prev => aplicarEventoCombate(prev, evento, encontroId))
    }
    const channel = supabase
      .channel(`combate-${encontroId}-${idCanal}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combatentes', filter: `encontro_id=eq.${encontroId}` }, receber)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'combatentes' }, receber)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'condicoes_ativas' }, receber)
      .subscribe(status => {
        if (!vivo || status !== 'SUBSCRIBED') return
        if (jaConectou) recarregarEmBreve()
        // Combate recém-iniciado: quem entrou antes de este canal ouvir só aparece buscando.
        else if (nascidoRef.current === encontroId) carregarCombatentes(encontroId)
        jaConectou = true
      })
    return () => { vivo = false; supabase.removeChannel(channel) }
  }, [encontroId, idCanal, anotar, carregarCombatentes, recarregarEmBreve])

  const setCombatentes = fn => setCombate(prev => ({ ...prev, combatentes: fn(prev.combatentes) }))
  const setCondicoes = fn => setCombate(prev => ({ ...prev, condicoes: fn(prev.condicoes) }))
  // Linha que acabei de gravar: entra como evento, porque o do Realtime pode chegar antes.
  const inserirAqui = (table, linhas) => setCombate(prev =>
    linhas.reduce((c, nova) => aplicarEventoCombate(c, { table, eventType: 'INSERT', new: nova }, encontroId), prev))

  // ---- Ações do encontro ----
  async function iniciarCombate(titulo) {
    const { data, error: err } = await supabase
      .from('encontros')
      .insert({ sessao_id: sessaoId, mesa_id: mesaId, titulo: (titulo || '').trim() || t('Combate'), ativo: true, rodada: 1, turno_atual: 0 })
      .select()
      .single()
    if (err) throw err
    abrirEncontro(data)
    return data
  }

  async function encerrarCombate() {
    if (!encontro) return
    const { error: err } = await supabase.from('encontros').update({ ativo: false }).eq('id', encontro.id)
    if (err) throw err
    abrirEncontro(null)
  }

  // Adiciona combatentes a partir de fichas (jogadores). `fichas`: [{ id, nome }]
  async function adicionarJogadores(fichas) {
    if (!encontro || !fichas?.length) return
    const jaPresentes = new Set(combatentes.filter(c => c.ficha_id).map(c => c.ficha_id))
    const novos = fichas
      .filter(f => !jaPresentes.has(f.id))
      .map(f => ({
        ficha_id: f.id,
        nome: f.nome || 'Personagem',
        tipo: 'jogador',
        hp_atual: null,
        hp_maximo: null,
      }))
    await adicionarCombatentes(novos)
  }

  // Adiciona inimigos/NPCs efêmeros. quantidade>1 gera "Nome 1..N"
  async function adicionarInimigos({ nome, hp, ca, tipo = 'inimigo', quantidade = 1 }) {
    if (!encontro) return
    const qtd = Math.max(1, Number(quantidade) || 1)
    const hpN = hp !== '' && hp != null ? Number(hp) : null
    const caN = ca !== '' && ca != null ? Number(ca) : null
    const base = (nome || '').trim() || (tipo === 'aliado' ? t('Aliado') : tipo === 'npc' ? t('NPC') : t('Inimigo'))
    const linhas = Array.from({ length: qtd }, (_, i) => ({
      ficha_id: null,
      nome: qtd > 1 ? `${base} ${i + 1}` : base,
      tipo,
      hp_atual: hpN,
      hp_maximo: hpN,
      ca: caN,
    }))
    await adicionarCombatentes(linhas)
  }

  // F31.2 — insere combatentes já montados (invocação do bestiário) e devolve as linhas
  async function adicionarCombatentes(linhas) {
    if (!encontro || !linhas?.length) return []
    const { data, error: err } = await supabase
      .from('combatentes')
      .insert(linhas.map(l => ({ ...l, encontro_id: encontro.id })))
      .select()
    if (err) throw err
    inserirAqui('combatentes', data || [])
    return data || []
  }

  // ---- Turnos e rodadas (14.3) ----
  // turno_atual é o índice na ordem de iniciativa (calculada igual no cliente).
  // A matemática só usa a QUANTIDADE de combatentes; a ordem importa só p/ o destaque.
  async function avancarTurno(dir) {
    if (!encontro) return
    const n = combatentes.filter(c => !c.reserva).length // F32.4 — reserva não tem turno
    if (n === 0) return
    let turno = encontro.turno_atual ?? 0
    let rodada = encontro.rodada ?? 1
    if (dir > 0) {
      if (turno + 1 >= n) { turno = 0; rodada += 1 }
      else turno += 1
    } else {
      if (turno - 1 < 0) {
        if (rodada > 1) { turno = n - 1; rodada -= 1 }
        // rodada 1, turno 0: não recua
      } else {
        turno -= 1
      }
    }
    // Expiração de condições ao ENTRAR numa nova rodada (14.4). Só o mestre avança,
    // então um único escritor apaga as expiradas; o Realtime propaga a remoção.
    let expiradas = []
    if (rodada > (encontro.rodada ?? 1)) {
      const nomePorComb = Object.fromEntries(combatentes.map(c => [c.id, c.nome]))
      expiradas = condicoes
        .filter(cond => cond.duracao_rodadas != null && (rodada - (cond.rodada_inicio ?? rodada)) >= cond.duracao_rodadas)
        .map(cond => ({ ...cond, combatenteNome: nomePorComb[cond.combatente_id] || 'combatente' }))
      if (expiradas.length > 0) {
        const ids = expiradas.map(e => e.id)
        await supabase.from('condicoes_ativas').delete().in('id', ids)
        setCondicoes(prev => prev.filter(c => !ids.includes(c.id)))
      }
    }

    setEncontro(prev => (prev ? { ...prev, turno_atual: turno, rodada } : prev))
    const { error: err } = await supabase
      .from('encontros')
      .update({ turno_atual: turno, rodada })
      .eq('id', encontro.id)
    if (err) { await carregar(); throw err }
    return { turno, rodada, expiradas }
  }

  const proximoTurno = () => avancarTurno(+1)
  const turnoAnterior = () => avancarTurno(-1)

  // F32.4 — troca: o suplente entra no lugar do titular, herdando a iniciativa
  async function trocarReserva(saiId, entraId) {
    const { patches, narracao } = planejarTroca(combatentes, saiId, entraId)
    for (const { id, ...campos } of patches) {
      const { error: err } = await supabase.from('combatentes').update(campos).eq('id', id)
      if (err) throw err
    }
    setCombatentes(prev => prev.map(c => {
      const p = patches.find(x => x.id === c.id)
      return p ? { ...c, ...p } : c
    }))
    return narracao
  }

  /** Manda alguém para o banco (ou traz de volta) sem trocar com ninguém. */
  async function definirReserva(id, reserva) {
    const { error: err } = await supabase.from('combatentes').update({ reserva }).eq('id', id)
    if (err) throw err
    setCombatentes(prev => prev.map(c => (c.id === id ? { ...c, reserva } : c)))
  }

  async function removerCombatente(id) {
    const { error: err } = await supabase.from('combatentes').delete().eq('id', id)
    if (err) throw err
    setCombatentes(prev => prev.filter(c => c.id !== id))
  }

  // Reordena (desempate manual): grava `ordem` = índice na nova ordem (14.7)
  async function reordenar(idsEmOrdem) {
    const ordemPorId = {}
    idsEmOrdem.forEach((id, idx) => { ordemPorId[id] = idx })
    setCombatentes(prev => prev.map(c => (ordemPorId[c.id] != null ? { ...c, ordem: ordemPorId[c.id] } : c)))
    await Promise.all(
      idsEmOrdem.map((id, idx) => supabase.from('combatentes').update({ ordem: idx }).eq('id', id))
    )
  }

  async function atualizarCombatente(id, patch) {
    setCombatentes(prev => prev.map(c => (c.id === id ? { ...c, ...patch } : c)))
    const { error: err } = await supabase.from('combatentes').update(patch).eq('id', id)
    if (err) { await carregarCombatentes(encontroIdRef.current); throw err }
  }

  // ---- Condições ativas (14.4) ----
  async function aplicarCondicao(combatenteId, { nome, descricao, duracaoRodadas, modificadorConfig, efeitoTurno = null }) {
    const payload = {
      combatente_id: combatenteId,
      nome: (nome || '').trim() || t('Condição'),
      descricao: (descricao || '').trim() || null,
      duracao_rodadas: duracaoRodadas !== '' && duracaoRodadas != null ? Number(duracaoRodadas) : null,
      rodada_inicio: encontro?.rodada ?? 1,
      modificador_config: modificadorConfig || null,
      efeito_turno: efeitoTurno || null, // F32.3 — dano/cura por rodada
    }
    const { data, error: err } = await supabase.from('condicoes_ativas').insert(payload).select().single()
    if (err) throw err
    inserirAqui('condicoes_ativas', [data])
    return data
  }

  async function removerCondicao(id) {
    const { error: err } = await supabase.from('condicoes_ativas').delete().eq('id', id)
    if (err) throw err
    setCondicoes(prev => prev.filter(c => c.id !== id))
  }

  return {
    encontro, combatentes, condicoes, loading, error, conectado,
    refetch: carregar,
    iniciarCombate, encerrarCombate,
    adicionarJogadores, adicionarInimigos, adicionarCombatentes, removerCombatente, atualizarCombatente,
    proximoTurno, turnoAnterior, reordenar,
    aplicarCondicao, removerCondicao,
    trocarReserva, definirReserva,
  }
}
