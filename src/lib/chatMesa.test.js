import { describe, it, expect } from 'vitest'
import { interpretarEntrada, destinatarios, opcoesDestino, rotuloSussurro, contarNaoLidas, TAMANHO_MAX_MENSAGEM, agruparMensagens, linhaDoTempo } from './chatMesa'

const membros = [
  { usuario_id: 'm', nome: 'Mestre', role: 'mestre' },
  { usuario_id: 'c', nome: 'Co', role: 'co-mestre' },
  { usuario_id: 'a', nome: 'Aria', role: 'jogador' },
  { usuario_id: 'b', nome: 'Borin', role: 'jogador' },
]
const nomeDe = id => membros.find(m => m.usuario_id === id)?.nome || 'Jogador'

describe('interpretarEntrada', () => {
  it('texto comum vira mensagem (aparado); vazio é nada', () => {
    expect(interpretarEntrada('  olá mesa \n')).toEqual({ tipo: 'mensagem', texto: 'olá mesa' })
    expect(interpretarEntrada('   ')).toBeNull()
  })
  it('/r rola com rótulo opcional', () => {
    expect(interpretarEntrada('/r 2d6+3 ataque com espada')).toEqual({ tipo: 'rolagem', notacao: '2d6+3', rotulo: 'ataque com espada' })
    expect(interpretarEntrada('/ROLL 1d20')).toEqual({ tipo: 'rolagem', notacao: '1d20', rotulo: null })
    expect(interpretarEntrada('/rolar 4d6kh3')).toMatchObject({ tipo: 'rolagem', notacao: '4d6kh3' })
  })
  it('/r inválido ou sem notação é erro, não mensagem', () => {
    expect(interpretarEntrada('/r banana').tipo).toBe('erro')
    expect(interpretarEntrada('/r').tipo).toBe('erro')
  })
  it('comando desconhecido é erro', () => {
    expect(interpretarEntrada('/w Aria oi')).toMatchObject({ tipo: 'erro' })
  })
  it('mensagem acima do máximo é erro', () => {
    expect(interpretarEntrada('x'.repeat(TAMANHO_MAX_MENSAGEM)).tipo).toBe('mensagem')
    expect(interpretarEntrada('x'.repeat(TAMANHO_MAX_MENSAGEM + 1)).tipo).toBe('erro')
  })
})

describe('destinatários', () => {
  it('mesa toda = null; mestres = mestre + co-mestres, sem o autor', () => {
    expect(destinatarios('todos', membros, 'a')).toBeNull()
    expect(destinatarios('mestres', membros, 'a')).toEqual(['m', 'c'])
    expect(destinatarios('mestres', membros, 'm')).toEqual(['c'])
    expect(destinatarios('b', membros, 'a')).toEqual(['b'])
  })
  it('sussurro para si mesmo não vira sussurro vazio', () => {
    expect(destinatarios('a', membros, 'a')).toBeNull()
  })
  it('opções: sem "só os mestres" se não há outro mestre', () => {
    expect(opcoesDestino(membros, 'a').map(o => o.valor)).toEqual(['todos', 'mestres', 'm', 'c', 'b'])
    const soMestreEu = [membros[0], membros[2]]
    expect(opcoesDestino(soMestreEu, 'm').map(o => o.valor)).toEqual(['todos', 'a'])
  })
})

describe('rótulos e não lidas', () => {
  it('rótulo de sussurro para quem manda e quem recebe', () => {
    expect(rotuloSussurro({ autor_id: 'a', para: ['m', 'c'] }, 'a', nomeDe)).toBe('🤫 para Mestre e Co')
    expect(rotuloSussurro({ autor_id: 'a', para: ['m'] }, 'm', nomeDe)).toBe('🤫 sussurro para você')
    expect(rotuloSussurro({ autor_id: 'a', para: null }, 'm', nomeDe)).toBeNull()
  })
  it('conta só mensagens de outros depois do visto', () => {
    const msgs = [
      { autor_id: 'b', created_at: '2026-09-19T10:00:00+00:00' },
      { autor_id: 'a', created_at: '2026-09-19T10:05:00+00:00' },
      { autor_id: 'b', created_at: '2026-09-19T10:06:00.123456+00:00' },
    ]
    expect(contarNaoLidas(msgs, null, 'a')).toBe(2)
    expect(contarNaoLidas(msgs, '2026-09-19T10:00:00+00:00', 'a')).toBe(1)
    expect(contarNaoLidas(msgs, '2026-09-19T10:06:00.123456+00:00', 'a')).toBe(0)
  })
})

describe('F52 — mensagens agrupadas', () => {
  it('cola mensagens seguidas da mesma pessoa e separa por dia, autor e sussurro', () => {
    const t = (h, min) => new Date(2026, 9, 1, h, min).toISOString()
    const msgs = [
      { id: 1, autor_id: 'a', created_at: t(20, 0) },
      { id: 2, autor_id: 'a', created_at: t(20, 2) },
      { id: 3, autor_id: 'b', created_at: t(20, 3) },
      { id: 4, autor_id: 'b', created_at: t(20, 30) },
      { id: 5, autor_id: 'b', created_at: t(20, 31), para: ['a'] },
      { id: 6, autor_id: 'b', created_at: new Date(2026, 9, 2, 9, 0).toISOString() },
    ]
    const g = agruparMensagens(msgs)
    expect(g.map(x => x.inicioGrupo)).toEqual([true, false, true, true, true, true])
    expect(g.map(x => x.novoDia)).toEqual([true, false, false, false, false, true])
  })
})

describe('linhaDoTempo', () => {
  it('ordena por created_at, marca o tipo e é estável no empate', () => {
    const msgs = [{ id: 'm1', created_at: '2026-01-01T10:00:00Z' }, { id: 'm2', created_at: '2026-01-01T10:02:00Z' }]
    const rols = [{ id: 'r2', created_at: '2026-01-01T10:02:00Z' }, { id: 'r1', created_at: '2026-01-01T10:01:00Z' }]
    const l = linhaDoTempo(msgs, rols)
    expect(l.map(x => x.id)).toEqual(['m1', 'r1', 'm2', 'r2'])
    expect(l.map(x => x.tipo)).toEqual(['mensagem', 'rolagem', 'mensagem', 'rolagem'])
    expect(linhaDoTempo()).toEqual([])
  })
})
