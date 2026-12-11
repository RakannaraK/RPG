import { describe, expect, it } from 'vitest'
import { lerContato } from './contato'

describe('lerContato', () => {
  it('aceita convite do Discord e e-mail válidos; o Discord tem preferência no link', () => {
    const c = lerContato({ VITE_DISCORD_URL: 'https://discord.gg/abc123', VITE_CONTATO_EMAIL: 'oi@dadoepena.com.br' })
    expect(c).toEqual({ discord: 'https://discord.gg/abc123', email: 'oi@dadoepena.com.br', link: 'https://discord.gg/abc123' })
  })
  it('sem Discord, o link vira mailto', () => {
    expect(lerContato({ VITE_CONTATO_EMAIL: ' oi@dadoepena.com.br ' }).link).toBe('mailto:oi@dadoepena.com.br')
  })
  it('recusa endereço que não é convite do Discord nem e-mail', () => {
    const c = lerContato({ VITE_DISCORD_URL: 'javascript:alert(1)', VITE_CONTATO_EMAIL: 'x@y' })
    expect(c).toEqual({ discord: null, email: null, link: null })
    expect(lerContato({ VITE_DISCORD_URL: 'http://discord.gg/abc' }).discord).toBeNull()
    expect(lerContato({ VITE_DISCORD_URL: 'https://evil.com/discord.gg/abc' }).discord).toBeNull()
  })
  it('sem nada configurado, nada aparece', () => {
    expect(lerContato({})).toEqual({ discord: null, email: null, link: null })
  })
})
