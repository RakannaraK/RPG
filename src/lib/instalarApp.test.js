import { describe, it, expect } from 'vitest'
import { plataformaDoAgente } from './instalarApp'

describe('plataformaDoAgente', () => {
  it('iPhone e iPad antigo são ios', () => {
    expect(plataformaDoAgente('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe('ios')
    expect(plataformaDoAgente('Mozilla/5.0 (iPad; CPU OS 12_0 like Mac OS X)')).toBe('ios')
  })
  it('iPad moderno (Macintosh) cai em computador', () => {
    expect(plataformaDoAgente('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15')).toBe('computador')
  })
  it('Android', () => {
    expect(plataformaDoAgente('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile')).toBe('android')
  })
  it('Windows e vazio', () => {
    expect(plataformaDoAgente('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBe('computador')
    expect(plataformaDoAgente()).toBe('computador')
  })
})
