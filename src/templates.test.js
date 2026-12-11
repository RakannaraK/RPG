import { describe, it, expect } from 'vitest'
import { TEMPLATES_SISTEMA } from './templates'
import { avaliarFormula, validarFormula } from './lib/formulaEngine'
import { desserializarSistema, montarPayloadImportacao } from './engines/systemSerializer'

describe('TEMPLATES_SISTEMA', () => {
  it('tem ao menos um modelo, todos com id/nome/dados válidos', () => {
    expect(TEMPLATES_SISTEMA.length).toBeGreaterThan(0)
    for (const t of TEMPLATES_SISTEMA) {
      expect(typeof t.id).toBe('string')
      expect(t.nome).toBeTruthy()
      expect(t.dados?.sistema?.nome).toBeTruthy()
    }
  })

  it('cada modelo passa pelo pipeline de import e gera payload com ids remapeados', () => {
    const SID = '00000000-0000-4000-8000-0000000000aa'
    for (const t of TEMPLATES_SISTEMA) {
      const grafo = desserializarSistema(t.dados)
      const payload = montarPayloadImportacao(grafo, SID)
      expect(payload.sistema.id).toBe(SID)
      expect(payload.sistema.nome).toBe(t.dados.sistema.nome)
      const idsModelo = new Set((t.dados.atributos || []).map(a => a.id))
      for (const a of payload.atributos) {
        expect(a.sistema_id).toBe(SID)
        expect(idsModelo.has(a.id)).toBe(false)
        // o banco exige regra_rolagem NOT NULL — o modelo "Atributos & d20" quebrava aqui
        expect(a.regra_rolagem?.tipo).toBeTruthy()
      }
    }
  })
})

describe('importação sem regra de rolagem', () => {
  it('atributo sem regra entra com valor fixo 0 (o banco não aceita vazio)', () => {
    const payload = montarPayloadImportacao({ sistema: { nome: 'X' }, atributos: [{ id: 'a', nome: 'Força', regra_rolagem: null }, { id: 'b', nome: 'Agilidade' }] }, 'sid')
    expect(payload.atributos.map(a => a.regra_rolagem)).toEqual([{ tipo: 'fixo', valor: 0 }, { tipo: 'fixo', valor: 0 }])
  })
  it('regra existente fica como está', () => {
    const regra = { tipo: 'dados', quantidade: 3, lados: 6 }
    const payload = montarPayloadImportacao({ sistema: { nome: 'X' }, atributos: [{ id: 'a', nome: 'Força', regra_rolagem: regra }] }, 'sid')
    expect(payload.atributos[0].regra_rolagem).toEqual(regra)
  })
})

describe('modelo Fantasia 5e (SRD 5.1)', () => {
  const t = TEMPLATES_SISTEMA.find(x => x.id === 'fantasia5e')
  const SID = '00000000-0000-4000-8000-0000000000bb'
  const payload = montarPayloadImportacao(desserializarSistema(t.dados), SID)

  it('traz a atribuição CC-BY, sem marca registrada, e ids únicos', () => {
    expect(t.dados.sistema.descricao).toContain('https://creativecommons.org/licenses/by/4.0/legalcode.')
    expect(JSON.stringify(t.dados)).not.toMatch(/D&D|Dungeons/)
    const ids = [...JSON.stringify(t.dados).matchAll(/"id":"([0-9a-f-]{36})"/g)].map(x => x[1])
    expect(new Set(ids).size).toBe(ids.length)
    const usados = JSON.stringify(TEMPLATES_SISTEMA.filter(x => x !== t)).match(/[0-9a-f]{8}-0000-4000/g) || []
    expect(usados.some(u => ids.some(i => i.startsWith(u.slice(0, 8))))).toBe(false)
  })

  it('tem 6 atributos, 18 perícias + 6 salvaguardas, 12 classes e 9 raças', () => {
    expect(payload.atributos).toHaveLength(6)
    expect(payload.pericias).toHaveLength(24)
    expect(payload.classes).toHaveLength(12)
    expect(payload.racas).toHaveLength(9)
    const attrIds = new Set(payload.atributos.map(x => x.id))
    expect(payload.pericias.every(p => attrIds.has(p.atributo_base_id))).toBe(true)
  })

  it('modificadores de raça apontam para a raça e para atributos remapeados', () => {
    const racaIds = new Set(payload.racas.map(r => r.id))
    const attrIds = new Set(payload.atributos.map(x => x.id))
    expect(payload.modificadores.length).toBeGreaterThan(9)
    for (const mod of payload.modificadores) {
      expect(racaIds.has(mod.raca_id)).toBe(true)
      expect(mod.id).toBeTruthy()
      if (mod.tipo === 'atributo') expect(attrIds.has(mod.alvo)).toBe(true)
    }
  })

  it('fórmulas: modificador, proficiência por nível e CA', () => {
    const cfg = t.dados.sistema.config_layout
    expect(validarFormula(cfg.formula_proficiencia).valida).toBe(true)
    const prof = nivel => avaliarFormula(cfg.formula_proficiencia, { nivel })
    expect([prof(1), prof(4), prof(5), prof(9), prof(17), prof(20)]).toEqual([2, 2, 3, 4, 6, 6])
    for (const c of cfg.campos_combate.filter(x => x.tipo === 'calculado')) expect(validarFormula(c.formula).valida).toBe(true)
  })
})
