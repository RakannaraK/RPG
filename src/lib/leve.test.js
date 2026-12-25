import { describe, it, expect, vi } from 'vitest'
import { atributosDeAparencia, criarGravacaoAdiada, maquinaFraca, resolverEfeitos, EFEITOS } from './personalizacao'
import { caminhoSvg, caminhoVisivel, poligonoVisivel } from './visao'

const BOA = { hardwareConcurrency: 8, deviceMemory: 8 }
const FRACA = { hardwareConcurrency: 4 }

describe('efeitos automáticos (F72)', () => {
  it('é o primeiro da lista (o padrão)', () => expect(EFEITOS[0].id).toBe('auto'))

  it('máquina fraca por núcleos ou memória; sem informação conta como boa', () => {
    expect(maquinaFraca(FRACA)).toBe(true)
    expect(maquinaFraca({ hardwareConcurrency: 8, deviceMemory: 4 })).toBe(true)
    expect(maquinaFraca(BOA)).toBe(false)
    expect(maquinaFraca({})).toBe(false)
  })

  it('auto segue o aparelho; escolha explícita vence', () => {
    expect(resolverEfeitos('auto', FRACA)).toBe('sutis')
    expect(resolverEfeitos(undefined, BOA)).toBe('completos')
    expect(resolverEfeitos('sempre', FRACA)).toBe('completos')
    expect(resolverEfeitos('completos', FRACA)).toBe('sutis') // padrão antigo, gravado sem escolha
    expect(resolverEfeitos('desligados', BOA)).toBe('desligados')
  })

  it('só o que não é completo liga o modo leve', () => {
    expect(atributosDeAparencia({ efeitos: 'auto' }, FRACA)).toMatchObject({ 'data-efeitos': 'sutis', 'data-leve': 'sim' })
    expect(atributosDeAparencia({ efeitos: 'auto' }, BOA)).toMatchObject({ 'data-efeitos': null, 'data-leve': null })
    expect(atributosDeAparencia({ efeitos: 'desligados' }, BOA)['data-leve']).toBe('sim')
    expect(atributosDeAparencia({ efeitos: 'sempre' }, FRACA)['data-leve']).toBe(null)
  })
})

describe('gravação adiada das preferências (BD-13)', () => {
  it('grava só o último valor, uma vez, e resolve quem esperou', async () => {
    vi.useFakeTimers()
    const gravar = vi.fn()
    const g = criarGravacaoAdiada(gravar, 400)
    const a = g.agendar(1)
    vi.advanceTimersByTime(300)
    const b = g.agendar(2)
    vi.advanceTimersByTime(399)
    expect(gravar).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    await Promise.all([a, b])
    expect(gravar.mock.calls).toEqual([[2]])
    g.agendar(3)
    g.agora() // página escondida
    g.agora()
    expect(gravar.mock.calls).toEqual([[2], [3]])
    vi.useRealTimers()
  })
})

describe('caminho de visão guardado (PC-07)', () => {
  const dim = { largura: 500, altura: 400 }
  const paredes = [{ x1: 100, y1: 0, x2: 100, y2: 200 }]

  it('dá o mesmo desenho do cálculo direto e reaproveita pela posição', () => {
    const esperado = caminhoSvg(poligonoVisivel({ x: 50, y: 50 }, paredes, dim))
    expect(caminhoVisivel(50, 50, paredes, dim)).toBe(esperado)
    const espiao = vi.spyOn(Math, 'atan2')
    expect(caminhoVisivel(50, 50, paredes, dim)).toBe(esperado)
    expect(espiao).not.toHaveBeenCalled()
    caminhoVisivel(60, 50, paredes, dim)
    expect(espiao).toHaveBeenCalled()
    espiao.mockRestore()
  })
})
