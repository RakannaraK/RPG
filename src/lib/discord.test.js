import { describe, it, expect } from 'vitest'
import { webhookDiscordValido } from './discord'

const TOKEN = 'abcdefghijklmnopqrstuvwxyz-_0123'

describe('webhookDiscordValido', () => {
  it('aceita os domínios do Discord', () => {
    for (const h of ['discord.com', 'discordapp.com', 'ptb.discord.com', 'canary.discordapp.com'])
      expect(webhookDiscordValido(`https://${h}/api/webhooks/123456789012345678/${TOKEN}`)).toBe(true)
  })
  it('recusa o que o CHECK recusa', () => {
    for (const u of [
      '', null, undefined, 42,
      `http://discord.com/api/webhooks/123456789012345678/${TOKEN}`,
      `https://evil.com/api/webhooks/123456789012345678/${TOKEN}`,
      `https://discord.com.evil.com/api/webhooks/123456789012345678/${TOKEN}`,
      `https://discord.com/api/webhooks/1234/${TOKEN}`,
      'https://discord.com/api/webhooks/123456789012345678/curto',
      `https://discord.com/api/webhooks/123456789012345678/${TOKEN}?x=1`,
      ` https://discord.com/api/webhooks/123456789012345678/${TOKEN}`,
    ]) expect(webhookDiscordValido(u)).toBe(false)
  })
})
