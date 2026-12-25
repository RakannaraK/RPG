import { describe, it, expect, vi } from 'vitest'

const consulta = vi.fn(() => Promise.resolve({ data: [{ usuario_id: 'u' }], error: null }))
vi.mock('../lib/supabase', () => ({ supabase: { from: () => ({ select: () => ({ eq: consulta }) }) } }))
const { buscarMembros, limparMembros } = await import('./useMembrosMesa')

describe('buscarMembros', () => {
  it('divide a consulta por 30 s; limparMembros e a validade buscam de novo', async () => {
    vi.useFakeTimers()
    await Promise.all([buscarMembros('m1'), buscarMembros('m1')])
    expect(consulta).toHaveBeenCalledTimes(1)
    limparMembros('m1')
    await buscarMembros('m1')
    expect(consulta).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(30_001)
    await buscarMembros('m1')
    expect(consulta).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })

  it('erro não fica guardado', async () => {
    consulta.mockResolvedValueOnce({ data: null, error: { message: 'x' } })
    expect(await buscarMembros('m2')).toEqual([])
    expect(await buscarMembros('m2')).toHaveLength(1)
  })
})
