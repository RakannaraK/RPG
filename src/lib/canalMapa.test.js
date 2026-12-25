import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ canais: [], criados: [] }))
vi.mock('./supabase', () => ({
  supabase: {
    realtime: { setAuth: vi.fn(async () => {}) },
    getChannels: () => [...h.canais],
    channel: (nome, opcoes) => {
      const existente = h.canais.find(c => c.topic === `realtime:${nome}`)
      if (existente) return existente
      const canal = {
        topic: `realtime:${nome}`, opcoes,
        on: vi.fn((tipo, filtro, fn) => { canal.receber = fn; return canal }),
        subscribe: vi.fn(fn => { fn('SUBSCRIBED'); return canal }),
        send: vi.fn(async () => 'ok'),
        httpSend: vi.fn(async () => ({ success: true })),
      }
      h.canais.push(canal)
      h.criados.push(canal)
      return canal
    },
    removeChannel: vi.fn(async canal => {
      await Promise.resolve()
      h.canais = h.canais.filter(c => c.topic !== canal.topic)
    }),
  },
}))

import { ouvirMapa, enviarAvulso, pontoValido, corValida } from './canalMapa'

const assentar = () => new Promise(r => setTimeout(r, 0))

beforeEach(() => { h.canais = []; h.criados = [] })

describe('canalMapa', () => {
  it('um canal privado por mesa, distribui por evento e fecha no último', async () => {
    const a = vi.fn(), b = vi.fn()
    const um = ouvirMapa('m1', { ping: a })
    const dois = ouvirMapa('m1', { regua: b })
    await assentar()
    expect(h.criados).toHaveLength(1)
    expect(h.criados[0].opcoes.config).toEqual({ private: true, broadcast: { self: false } })

    h.criados[0].receber({ event: 'ping', payload: { x: 1 } })
    h.criados[0].receber({ event: 'constructor', payload: {} })
    h.criados[0].receber({ event: 'ping', payload: null })
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).not.toHaveBeenCalled()

    um.parar()
    expect(h.canais).toHaveLength(1)
    dois.parar()
    await assentar()
    expect(h.canais).toHaveLength(0)
  })

  it('desmontar e montar na hora não deixa canal morto', async () => {
    const primeiro = ouvirMapa('m2', {})
    await assentar()
    primeiro.parar()
    const fn = vi.fn()
    const segundo = ouvirMapa('m2', { ping: fn })
    await assentar()
    expect(h.criados).toHaveLength(2)
    expect(h.canais).toEqual([h.criados[1]])
    segundo.enviar('ping', {})
    expect(h.criados[1].send).toHaveBeenCalled()
    segundo.parar()
  })

  it('enviarAvulso sem ouvinte usa HTTP e larga o canal; com ouvinte usa o compartilhado', async () => {
    await enviarAvulso('m3', 'vfx', { efeitoId: 'x' })
    expect(h.criados[0].httpSend).toHaveBeenCalledWith('vfx', { efeitoId: 'x' })
    expect(h.canais).toHaveLength(0)

    const fn = vi.fn()
    const uso = ouvirMapa('m3', { vfx: fn })
    await assentar()
    await enviarAvulso('m3', 'vfx', { efeitoId: 'y' })
    expect(fn).toHaveBeenCalledWith({ efeitoId: 'y' })
    expect(h.criados[1].send).toHaveBeenCalled()
    expect(h.canais).toHaveLength(1)
    uso.parar()
  })

  it('validação', () => {
    expect(pontoValido({ x: 1, y: 2 })).toBe(true)
    expect(pontoValido({ x: '1', y: 2 })).toBe(false)
    expect(pontoValido(undefined)).toBe(false)
    expect(corValida('#A78BFA')).toBe(true)
    expect(corValida('url(http://x)')).toBe(false)
  })
})
