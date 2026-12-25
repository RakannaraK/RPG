import { describe, it, expect } from 'vitest'
import { normalizarRolagem, normalizarRolagens, MAX_DADOS } from './rolagemSegura'
import { naturalD20 } from './natural'

describe('normalizarRolagem', () => {
  it('dados que não são array viram lista vazia', () => {
    for (const dados of ['x', {}, { length: 1 }, 7, null]) {
      const r = normalizarRolagem({ resultados: { dados } })
      expect(r.resultados.dados).toEqual([])
      expect(() => naturalD20(r.resultados.dados)).not.toThrow()
    }
    expect(normalizarRolagem({ resultados: 'x' }).resultados).toEqual({})
  })

  it('corta em 500, tira dado sem número e corta textos', () => {
    const dados = [null, 'a', { lados: 6 }, ...Array.from({ length: 600 }, () => ({ lados: '6', valor: 3 }))]
    const r = normalizarRolagem({ rotulo: 'a'.repeat(5000), resultados: { dados, percentual: {} } })
    expect(r.resultados.dados.length).toBeLessThanOrEqual(MAX_DADOS)
    expect(r.resultados.dados[0]).toEqual({ lados: 6, valor: 3 })
    expect(r.rotulo).toHaveLength(300)
    expect(r.resultados.percentual).toBeNull()
  })

  it('preserva os campos usados por eventos', () => {
    const linha = {
      id: 1, autor_nome: 'Ana', notacao: '', total: 5, modo: 'faixas', critico: true, verificada: true,
      resultados: { dados: [], individuais: [2], mantidos: [2], descartados: [], modificador: 0, skin: 's',
        som: { presetId: 'p' }, aplicavel: { tipo: 'dano', valor: 5, origem: 'Bola' } },
      resultado_estruturado: { modo: 'faixas', total: 8, faixa: { rotulo: 'Ok', texto: 't', cor: 'verde' } },
    }
    expect(normalizarRolagem(linha)).toEqual({ ...linha, rotulo: undefined })
  })

  it('a lista descarta o que não é linha', () => {
    expect(normalizarRolagens([null, 'x', { id: 1 }])).toHaveLength(1)
    expect(normalizarRolagens(null)).toEqual([])
  })
})
