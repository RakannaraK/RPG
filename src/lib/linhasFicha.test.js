import { describe, it, expect } from 'vitest'
import {
  TABELAS_FILHAS, aplicarEvento, aplicarEventoCombate, entraNaSessao, faltamLinhas,
  fichaDoCard, fichasComCard, idsParaCarregar, ordenarCombatentes, trocarLinhas,
} from './linhasFicha'

const cheias = () => Object.fromEntries(TABELAS_FILHAS.map(tabela => [tabela, []]))

describe('aplicarEvento', () => {
  const linhas = [{ id: 'a', hp: 10, notas: 'texto grande' }, { id: 'b', hp: 5 }]

  it('mescla: coluna que não veio no evento fica', () => {
    const r = aplicarEvento(linhas, { eventType: 'UPDATE', new: { id: 'a', hp: 3 } })
    expect(r[0]).toEqual({ id: 'a', hp: 3, notas: 'texto grande' })
    expect(r[1]).toBe(linhas[1])
  })

  it('não duplica, só insere quando pedido e DELETE alheio não muda nada', () => {
    const novo = { eventType: 'INSERT', new: { id: 'c' } }
    expect(aplicarEvento(linhas, novo)).toBe(linhas)
    expect(aplicarEvento(aplicarEvento(linhas, novo, true), novo, true)).toHaveLength(3)
    expect(aplicarEvento(linhas, { eventType: 'DELETE', new: {}, old: { id: 'z' } })).toBe(linhas)
    expect(aplicarEvento(linhas, { eventType: 'DELETE', new: {}, old: { id: 'a' } })).toEqual([linhas[1]])
  })
})

describe('fichas da sessão', () => {
  const heroi = { id: 'heroi', tipo_ficha: 'personagem', nome_personagem: 'Aria', forma_ativa_id: 'lobo' }
  const lobo = { id: 'lobo', tipo_ficha: 'forma', forma_de_id: 'heroi', nome_personagem: 'Lobo' }
  const urso = { id: 'urso', tipo_ficha: 'forma', forma_de_id: 'heroi' }
  const orc = { id: 'orc', tipo_ficha: 'criatura' }
  const boss = { id: 'boss', tipo_ficha: 'criatura', origem_id: 'orc' }
  const fichas = [heroi, lobo, urso, orc, boss]

  it('bestiário fora, cópia em jogo dentro, forma sem card próprio', () => {
    expect(fichas.filter(entraNaSessao).map(f => f.id)).toEqual(['heroi', 'lobo', 'urso', 'boss'])
    expect(fichasComCard(fichas).map(f => f.id)).toEqual(['heroi', 'boss'])
    expect(idsParaCarregar(fichas)).toEqual(['heroi', 'lobo', 'boss'])
  })

  it('forma recém-ativada: vale a dona até as linhas da forma chegarem', () => {
    const porFicha = { heroi: cheias(), boss: cheias(), lobo: { pools_ficha: [] } }
    expect(faltamLinhas({ fichas, porFicha })).toBe(true)
    expect(fichaDoCard(heroi, { fichas, porFicha })).toBe(heroi)
    porFicha.lobo = cheias()
    expect(faltamLinhas({ fichas, porFicha })).toBe(false)
    expect(fichaDoCard(heroi, { fichas, porFicha })).toBe(lobo)
  })
})

describe('trocarLinhas', () => {
  const porFicha = { a: { pools_ficha: [{ ficha_id: 'a', atual: 1 }], slots_ficha: [] }, b: { pools_ficha: [] } }

  it('troca só a tabela e as fichas pedidas', () => {
    const r = trocarLinhas(porFicha, 'pools_ficha', ['a'], [{ ficha_id: 'a', atual: 9 }, { ficha_id: 'b', atual: 7 }])
    expect(r.a).toEqual({ pools_ficha: [{ ficha_id: 'a', atual: 9 }], slots_ficha: [] })
    expect(r.b).toBe(porFicha.b)
  })

  it('consulta que falhou mantém o que havia', () => {
    const r = trocarLinhas(porFicha, 'pools_ficha', ['a', 'c'], null)
    expect(r.a.pools_ficha).toBe(porFicha.a.pools_ficha)
    expect(r.c.pools_ficha).toEqual([])
  })
})

describe('combate', () => {
  const criado = '2026-12-25T10:00:00Z'
  const base = {
    combatentes: [{ id: '1', encontro_id: 'e', nome: 'Aria', ordem: 0, created_at: criado, defesa_pendente: { dano: 4 } }],
    condicoes: [{ id: 'c1', combatente_id: '1' }],
  }
  const comb = (eventType, nova, old) => ({ table: 'combatentes', eventType, new: nova || {}, old: old || {} })
  const cond = (eventType, nova, old) => ({ table: 'condicoes_ativas', eventType, new: nova || {}, old: old || {} })

  it('entra, muda sem perder coluna e sai (DELETE só traz o id)', () => {
    let c = aplicarEventoCombate(base, comb('INSERT', { id: '2', encontro_id: 'e', nome: 'Orc', created_at: criado }), 'e')
    expect(c.combatentes.map(x => x.id)).toEqual(['1', '2'])
    c = aplicarEventoCombate(c, comb('UPDATE', { id: '1', encontro_id: 'e', iniciativa: 12 }), 'e')
    expect(c.combatentes[0]).toMatchObject({ nome: 'Aria', iniciativa: 12, defesa_pendente: { dano: 4 } })
    c = aplicarEventoCombate(c, comb('DELETE', null, { id: '1' }), 'e')
    expect(c.combatentes.map(x => x.id)).toEqual(['2'])
  })

  it('o que é de outro combate não muda nada', () => {
    expect(aplicarEventoCombate(base, comb('INSERT', { id: '9', encontro_id: 'outro' }), 'e')).toBe(base)
    expect(aplicarEventoCombate(base, comb('DELETE', null, { id: '9' }), 'e')).toBe(base)
    expect(aplicarEventoCombate(base, cond('INSERT', { id: 'c9', combatente_id: '9' }), 'e')).toBe(base)
    expect(aplicarEventoCombate(base, cond('DELETE', null, { id: 'c9' }), 'e')).toBe(base)
    expect(aplicarEventoCombate(base, { table: 'encontros', eventType: 'UPDATE', new: { id: 'e' } }, 'e')).toBe(base)
  })

  it('condição entra uma vez só e sai pelo id', () => {
    const nova = cond('INSERT', { id: 'c2', combatente_id: '1' })
    const c = aplicarEventoCombate(aplicarEventoCombate(base, nova, 'e'), nova, 'e')
    expect(c.condicoes.map(x => x.id)).toEqual(['c1', 'c2'])
    expect(aplicarEventoCombate(c, cond('DELETE', null, { id: 'c1' }), 'e').condicoes.map(x => x.id)).toEqual(['c2'])
  })

  it('criados juntos ficam na mesma ordem em qualquer tela', () => {
    const goblins = [10, 2, 1].map(n => ({ id: `g${n}`, nome: `Goblin ${n}`, ordem: 0, created_at: criado }))
    expect(ordenarCombatentes(goblins).map(g => g.id)).toEqual(['g1', 'g2', 'g10'])
    expect(ordenarCombatentes([...goblins].reverse()).map(g => g.id)).toEqual(['g1', 'g2', 'g10'])
  })
})
