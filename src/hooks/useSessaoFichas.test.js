import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Banco e Realtime falsos: cada consulta fica pendente até o teste responder.
let consultas = []
let canais = []
vi.mock('../lib/supabase', () => {
  const from = tabela => {
    const c = { tabela, ids: null }
    const p = new Promise(responder => { c.responder = data => responder({ data, error: null }) })
    const q = {
      select: () => q, eq: () => q, or: () => q, order: () => q,
      in: (_, ids) => { c.ids = ids; return q },
      then: (a, b) => { if (!consultas.includes(c)) consultas.push(c); return p.then(a, b) },
    }
    return q
  }
  const channel = nome => {
    const canal = {
      nome, ouvintes: [],
      on: (_, filtro, fn) => { canal.ouvintes.push({ ...filtro, fn }); return canal },
      subscribe: fn => { canal.status = fn; return canal },
    }
    canais.push(canal)
    return canal
  }
  return { supabase: { from, channel, removeChannel: c => { c.removido = true } } }
})
const { acompanharFichas, montarCards, pacoteDoSistema } = await import('./useSessaoFichas')

const heroi = { id: 'h', mesa_id: 'm', tipo_ficha: 'personagem', nome_personagem: 'Aria', hp_atual: 10, hp_maximo: 10, notas: 'longas' }
const mago = { ...heroi, id: 'g', nome_personagem: 'Galdor' }
const lobo = { ...heroi, id: 'l', tipo_ficha: 'forma', forma_de_id: 'h', nome_personagem: 'Lobo', hp_atual: 3 }
const SIS = {}

const passar = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms) }
/** Responde as consultas pendentes (fichas com a lista; filhas com as linhas dadas) e devolve quais eram. */
async function responder(fichas, filhas = {}) {
  await passar()
  const feitas = []
  while (consultas.length) {
    const lote = consultas.splice(0)
    for (const c of lote) {
      feitas.push(c.tabela)
      c.responder(c.tabela === 'fichas' ? fichas : filhas[c.tabela] || [])
    }
    await passar()
  }
  return feitas
}
const evento = (tabela, eventType, nova, old = {}) => {
  for (const canal of canais.filter(c => !c.removido)) {
    canal.ouvintes.filter(o => o.table === tabela).forEach(o => o.fn({ table: tabela, eventType, new: nova || {}, old }))
  }
}

describe('acompanharFichas', () => {
  let dados, conectado, painel
  const cards = () => montarCards(dados, SIS)
  beforeEach(() => {
    vi.useFakeTimers()
    consultas = []
    canais = []
    painel = acompanharFichas('m', 'x', d => { dados = d }, c => { conectado = c })
  })
  afterEach(() => { painel.fechar(); vi.useRealTimers() })

  it('abre com 11 consultas; vida muda sem consulta e sem perder coluna', async () => {
    expect(await responder([heroi, mago, lobo])).toHaveLength(11)
    canais.forEach(c => c.status('SUBSCRIBED'))
    expect(conectado).toBe(true)
    const [antes, outro] = cards()
    evento('fichas', 'UPDATE', { id: 'h', tipo_ficha: 'personagem', hp_atual: 4 })
    await passar(1000)
    expect(consultas).toHaveLength(0)
    expect(cards()[0].hpAtual).toBe(4)
    expect(cards()[0].ficha.notas).toBe('longas')
    expect(cards()[0]).not.toBe(antes)
    expect(cards()[1]).toBe(outro) // o card de quem não mudou é o mesmo
  })

  it('eventos de tabela filha se juntam numa consulta só daquelas fichas', async () => {
    await responder([heroi, mago])
    for (const id of ['h', 'g', 'h']) evento('pools_ficha', 'UPDATE', { id: 'p', ficha_id: id })
    evento('pools_ficha', 'UPDATE', { id: 'p', ficha_id: 'de-outra-mesa' })
    await passar(250)
    expect(consultas.map(c => [c.tabela, c.ids])).toEqual([['pools_ficha', ['h', 'g']]])
  })

  it('item apagado: o banco toca a data da ficha e a sessão busca só o que pode ter saído', async () => {
    await responder([{ ...heroi, updated_at: '2026-12-25T10:00:00+00:00' }, mago])
    evento('fichas', 'UPDATE', { ...heroi, updated_at: '2026-12-25T10:05:00+00:00' })
    await passar(250)
    expect(consultas.map(c => [c.tabela, c.ids.join()])).toEqual([['itens_ficha', 'h'], ['habilidades_ficha', 'h'], ['classes_ficha', 'h']])
    consultas = []
    evento('fichas', 'UPDATE', { ...heroi, hp_atual: 1, updated_at: '2026-12-25T10:06:00+00:00' })
    await passar(1000)
    expect(consultas).toHaveLength(0) // mudou a vida: nada saiu
  })

  it('criatura do bestiário não consulta; ficha nova recarrega e troca o canal sem vão', async () => {
    await responder([heroi])
    const [, filhas] = canais
    filhas.status('SUBSCRIBED')
    evento('fichas', 'UPDATE', { id: 'orc', tipo_ficha: 'criatura', origem_id: null, forma_de_id: null })
    await passar(1000)
    expect(consultas).toHaveLength(0)

    evento('fichas', 'INSERT', mago)
    await passar(250)
    expect(await responder([heroi, mago])).toHaveLength(11)
    expect(cards().map(c => c.id)).toEqual(['h', 'g'])
    const nova = canais.at(-1)
    expect(nova.ouvintes[0].filter).toBe('ficha_id=in.(h,g)')
    expect(filhas.removido).toBeUndefined()
    nova.status('SUBSCRIBED')
    expect(filhas.removido).toBe(true)
    // as filhas da ficha nova podem ter entrado antes de alguém ouvir
    await passar(250)
    expect(consultas.every(c => c.ids.join() === 'g')).toBe(true)
    expect(consultas).toHaveLength(10)
  })

  it('transformar: mostra a dona até as linhas da forma chegarem, depois a forma com o id da dona', async () => {
    await responder([heroi, lobo])
    evento('fichas', 'UPDATE', { id: 'h', forma_ativa_id: 'l' })
    expect(cards()[0]).toMatchObject({ id: 'h', nome: 'Aria', hpAtual: 10 })
    await passar(250)
    await responder([{ ...heroi, forma_ativa_id: 'l' }, lobo])
    expect(cards()).toHaveLength(1)
    expect(cards()[0]).toMatchObject({ id: 'h', nome: 'Aria (Lobo)', hpAtual: 3, forma: { id: 'l' } })
    evento('fichas', 'UPDATE', { id: 'l', hp_atual: 1 }) // dano na forma
    expect(cards()[0]).toMatchObject({ id: 'h', nome: 'Aria (Lobo)', hpAtual: 1 })
    evento('fichas', 'UPDATE', { id: 'h', forma_ativa_id: null })
    await passar(1000)
    expect(cards()[0]).toMatchObject({ id: 'h', nome: 'Aria', hpAtual: 10 })
    expect(cards()[0].forma).toBeUndefined()
  })

  it('resposta velha não apaga dado novo', async () => {
    await responder([heroi])
    painel.recarregar()
    await passar()
    const [lista] = consultas.splice(0)
    lista.responder([heroi]) // foto tirada com 10 de vida
    await passar()
    evento('fichas', 'UPDATE', { id: 'h', hp_atual: 2 })
    // um pedido mais novo, só dos pools, responde antes da carga completa
    const daCarga = consultas.splice(0)
    evento('pools_ficha', 'UPDATE', { id: 'p', ficha_id: 'h' })
    await passar(250)
    consultas.splice(0)[0].responder([{ ficha_id: 'h', pool_id: 'mana', atual: 1 }])
    await passar()
    daCarga.forEach(c => c.responder(c.tabela === 'pools_ficha' ? [{ ficha_id: 'h', pool_id: 'mana', atual: 9 }] : []))
    await passar()
    expect(cards()[0].hpAtual).toBe(2)
    expect(dados.porFicha.h.pools_ficha[0].atual).toBe(1)
  })

  it('reconexão dos dois canais faz uma recarga; fechar cancela o que estava na espera', async () => {
    await responder([heroi])
    canais.forEach(c => c.status('SUBSCRIBED'))
    canais.forEach(c => c.status('CHANNEL_ERROR'))
    expect(conectado).toBe(false)
    canais.forEach(c => c.status('SUBSCRIBED'))
    await passar(250)
    expect(await responder([heroi])).toHaveLength(11)
    evento('pools_ficha', 'UPDATE', { id: 'p', ficha_id: 'h' })
    painel.fechar()
    await passar(1000)
    expect(consultas).toHaveLength(0)
    expect(canais.every(c => c.removido)).toBe(true)
  })
  it('estado do sistema (Fome) aparece no card com o aviso e o efeito da faixa', async () => {
    await responder([heroi], { estados_ficha: [{ ficha_id: 'h', estado_id: 'fome', valor: 4 }] })
    const sistema = pacoteDoSistema({
      estados: [{ id: 'fome', nome: 'Fome', min: 0, max: 5, efeitos_por_faixa: [
        { de: 4, ate: 5, aviso: 'Faminto', modificadores: [{ id: 'x', tipo: 'vida_max', operacao: 'somar', valor: -3 }] },
      ] }],
    }, { racas: [], classes: [], habilidades: [], atributos: [], pericias: [], pools: [] })
    const [card] = montarCards(dados, sistema)
    expect(card.estados).toMatchObject([{ nome: 'Fome', valor: 4, aviso: 'Faminto' }])
    expect(card.hpMax).toBe(7)
  })
})
