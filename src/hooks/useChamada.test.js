import { describe, it, expect, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({ supabase: {} }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({}) }))
const { limitarVideo } = await import('./useChamada')

const parFalso = encodings => {
  const sender = { getParameters: () => ({ encodings }), setParameters: vi.fn(async () => {}) }
  return { sender, pc: { getTransceivers: () => [{ receiver: { track: { kind: 'video' } }, sender }] } }
}

describe('teto de vídeo da chamada (F72)', () => {
  it('câmera 250 kbps, tela 1200 kbps', async () => {
    const { pc, sender } = parFalso([{}])
    await limitarVideo(pc, false)
    expect(sender.setParameters).toHaveBeenLastCalledWith({ encodings: [{ maxBitrate: 250_000 }] })
    await limitarVideo(pc, true)
    expect(sender.setParameters).toHaveBeenLastCalledWith({ encodings: [{ maxBitrate: 1_200_000 }] })
  })

  it('antes de negociar (sem encodings) não mexe', async () => {
    const { pc, sender } = parFalso([])
    await limitarVideo(pc, false)
    expect(sender.setParameters).not.toHaveBeenCalled()
  })
})
