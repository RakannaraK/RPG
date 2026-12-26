import { describe, it, expect, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

import { mudouDeFora } from './useFicha'

describe('mudouDeFora', () => {
  const naTela = { id: 'f', hp_atual: 20, carteira: { po: 3 }, notas: 'x', updated_at: '1', created_at: '0' }
  it('ignora o eco do que já está na tela, mesmo com a data nova', () => {
    expect(mudouDeFora(naTela, { ...naTela, carteira: { po: 3 }, updated_at: '2' })).toBe(false)
    expect(mudouDeFora(naTela, { id: 'f', hp_atual: 20 })).toBe(false) // coluna grande que não veio não é mudança
  })
  it('percebe o dano e a mudança dentro de um objeto', () => {
    expect(mudouDeFora(naTela, { ...naTela, hp_atual: 15 })).toBe(true)
    expect(mudouDeFora(naTela, { ...naTela, carteira: { po: 4 } })).toBe(true)
  })
})
