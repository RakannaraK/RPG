import { describe, it, expect } from 'vitest'
import { ehAtorFoundry, foundryParaPortatil } from './importarFoundry'
import { planejarImportacao } from './fichaPortatil'

const sistema = {
  atributos: [{ id: 'a1', nome: 'Força' }, { id: 'a2', nome: 'Destreza' }],
  pericias: [{ id: 'p1', nome: 'Furtividade' }, { id: 'p2', nome: 'Atletismo' }],
  racas: [{ id: 'r1', nome: 'Elfo' }],
  classes: [{ id: 'c1', nome: 'Ladino' }],
}
const ator = {
  name: 'Lyra', type: 'character',
  system: {
    abilities: { str: { value: 10 }, dex: { value: 16 }, xyz: { value: 3 } },
    skills: { ste: { value: 2 }, ath: { value: 0 } },
    attributes: { hp: { value: 7, max: 20 } },
  },
  items: [
    { name: 'Rogue', type: 'class', system: { levels: 3 } },
    { name: 'Elf', type: 'race' },
    { name: 'Flecha', type: 'consumable', system: { quantity: 20 } },
    { name: 'Adaga', type: 'weapon' },
    { name: 'Magia', type: 'spell' },
  ],
}

describe('importarFoundry', () => {
  it('reconhece ator, inclusive formato antigo (data)', () => {
    expect(ehAtorFoundry(ator)).toBe(true)
    expect(ehAtorFoundry({ type: 'npc', data: { abilities: {} } })).toBe(true)
    expect(ehAtorFoundry({ type: 'vehicle', system: { abilities: {} } })).toBe(false)
    expect(ehAtorFoundry(null)).toBe(false)
  })

  it('converte e passa pelo planejarImportacao', () => {
    const plano = planejarImportacao(foundryParaPortatil(ator, sistema), sistema, () => 'x')
    expect(plano.ficha).toMatchObject({ nome_personagem: 'Lyra', nivel: 3, hp_atual: 7, hp_maximo: 20, raca_id: 'r1', classe_id: 'c1' })
    expect(plano.filhos.valores_atributos.map(r => [r.atributo_id, r.valor])).toEqual([['a1', 10], ['a2', 16]])
    expect(plano.filhos.pericias_ficha.map(r => r.pericia_id)).toEqual(['p1'])
    expect(plano.filhos.itens_ficha.map(i => i.nome)).toEqual(['Flecha', 'Adaga'])
    expect(plano.filhos.itens_ficha[0].descricao).toMatch(/20/)
  })

  it('sem atributo que case, erro claro; lixo não quebra', () => {
    expect(() => foundryParaPortatil(ator, { atributos: [{ id: 'z', nome: 'Mente' }] })).toThrow(/Fantasia 5e/)
    const f = foundryParaPortatil({ type: 'character', data: { abilities: { str: { value: 'abc' }, dex: { value: 12 } } }, items: 'x' }, sistema)
    expect(f.filhos.valores_atributos).toHaveLength(1)
    expect(f.ficha.nome_personagem).toBeTruthy()
  })
})
