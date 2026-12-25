import { describe, it, expect } from 'vitest'
import { escolherSessao } from './sessaoAuth'

const s = (id, extra = {}) => ({ access_token: Math.random(), user: { id, email: 'a@b.c', ...extra } })

describe('escolherSessao', () => {
  it('mantém o objeto antigo para a mesma pessoa', () => {
    const a = s('1')
    expect(escolherSessao(a, 'SIGNED_IN', s('1'))).toBe(a)
    expect(escolherSessao(a, 'TOKEN_REFRESHED', s('1'))).toBe(a)
  })

  it('troca em USER_UPDATED, outra pessoa, convidado convertido, entrada e saída', () => {
    const a = s('1', { is_anonymous: true })
    for (const [evento, nova] of [
      ['USER_UPDATED', s('1', { is_anonymous: true })],
      ['SIGNED_IN', s('2')],
      ['SIGNED_IN', s('1', { is_anonymous: false })],
      ['SIGNED_OUT', null],
    ]) expect(escolherSessao(a, evento, nova)).toBe(nova)
    const b = s('1')
    expect(escolherSessao(undefined, 'INITIAL_SESSION', b)).toBe(b)
  })
})
