import { describe, it, expect, vi } from 'vitest'

const upload = vi.fn()
const remove = vi.fn(async () => ({ error: null }))
const rpc = vi.fn()
let user = {}
vi.mock('./supabase', () => ({
  supabase: { rpc: (...a) => rpc(...a), auth: { getSession: async () => ({ data: { session: { user } } }) }, storage: { from: () => ({ upload, remove, getPublicUrl: c => ({ data: { publicUrl: `https://x/${c}` } }) }) } },
}))

import { apagarSeSolto, enviarArquivo } from './enviarArquivo'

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

describe('apagarSeSolto', () => {
  it('só apaga o que o banco diz que ninguém usa', async () => {
    rpc.mockResolvedValue({ data: { sem_uso: [] }, error: null })
    await apagarSeSolto('u/1.webp')
    expect(rpc).toHaveBeenCalledWith('meus_arquivos', { p_caminho: 'u/1.webp' })
    expect(remove).not.toHaveBeenCalled()
    rpc.mockResolvedValue({ data: { sem_uso: ['u/1.webp'] }, error: null })
    await apagarSeSolto('u/1.webp')
    expect(remove).toHaveBeenCalledWith(['u/1.webp'])
  })
  it('se a conferência falha, nada é apagado', async () => {
    remove.mockClear()
    rpc.mockResolvedValue({ data: null, error: { message: 'tempo esgotado' } })
    await expect(apagarSeSolto('u/1.webp')).rejects.toThrow('tempo esgotado')
    expect(remove).not.toHaveBeenCalled()
  })
})
