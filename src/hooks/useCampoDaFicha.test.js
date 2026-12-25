import { describe, it, expect } from 'vitest'
import { acompanhar } from './useCampoDaFicha'

describe('acompanhar', () => {
  it('campo intocado segue o valor novo', () => {
    expect(acompanhar(10, 10, 4)).toBe(4)
    expect(acompanhar('', '', 7)).toBe(7)
  })
  it('o que está sendo digitado fica', () => {
    expect(acompanhar('15', 10, 4)).toBe('15')
  })
  it('depois de salvar, volta a seguir (texto x número)', () => {
    expect(acompanhar('15', 15, 8)).toBe(8)
    expect(acompanhar('08', 8, 13)).toBe(13)
    expect(acompanhar('', 0, 5)).toBe('') // apagou para digitar outro
  })
})
