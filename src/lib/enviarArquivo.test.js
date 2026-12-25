import { describe, it, expect, vi } from 'vitest'

const upload = vi.fn()
let user = {}
vi.mock('./supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { user } } }) }, storage: { from: () => ({ upload, getPublicUrl: c => ({ data: { publicUrl: `https://x/${c}` } }) }) } },
}))

import { enviarArquivo } from './enviarArquivo'

describe('enviarArquivo', () => {
  it('manda tipo e cache longo e devolve a URL', async () => {
    upload.mockResolvedValue({ error: null })
    await expect(enviarArquivo('b', 'u/1.webp', { type: 'image/webp' })).resolves.toBe('https://x/u/1.webp')
    expect(upload.mock.calls[0][2]).toEqual({ contentType: 'image/webp', cacheControl: '31536000' })
  })
  it('traduz o erro de cota e repassa os outros', async () => {
    upload.mockResolvedValue({ error: { message: 'new row violates row-level security policy' } })
    await expect(enviarArquivo('b', 'c', {})).rejects.toThrow('Seu espaço de arquivos está cheio')
    user = { is_anonymous: true }
    await expect(enviarArquivo('b', 'c', {})).rejects.toThrow('Convidado não envia arquivos')
    upload.mockResolvedValue({ error: { message: 'Payload too large' } })
    await expect(enviarArquivo('b', 'c', {})).rejects.toThrow('Payload too large')
  })
})
