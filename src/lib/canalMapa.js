import { supabase } from './supabase'

/**
 * Fase 72 — UM canal privado por mesa (`mapa:<mesaId>`) para todo broadcast do mapa.
 * Nome fixo de propósito: navegadores diferentes precisam se ouvir. Os hooks da
 * página dividem o canal por contagem de uso.
 *
 * O que chega é não confiável (qualquer membro pode mandar lixo): quem ouve valida
 * com os ajudantes abaixo. Se a entrada no canal falhar, o mapa segue por postgres_changes.
 */
const canais = new Map() // mesaId → { ouvintes, canal, pronto }

const nomeDoTopico = mesaId => `mapa:${mesaId}`
const criarCanal = mesaId => supabase.channel(nomeDoTopico(mesaId), {
  config: { private: true, broadcast: { self: false } },
})

function distribuir(ouvintes, evento, payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return
  for (const fns of [...ouvintes]) {
    if (!Object.hasOwn(fns, evento)) continue
    try { fns[evento](payload) } catch (e) { console.error(e) }
  }
}

async function montar(mesaId, item) {
  await supabase.realtime.setAuth()
  if (canais.get(mesaId) !== item) return // já há outra montagem: não derrubar o canal dela
  // voltar à mesma mesa antes do removeChannel terminar devolveria o canal velho
  const velho = supabase.getChannels().find(c => c.topic === `realtime:${nomeDoTopico(mesaId)}`)
  if (velho) await supabase.removeChannel(velho)
  if (canais.get(mesaId) !== item) return // todos saíram enquanto esperava
  item.canal = criarCanal(mesaId)
  item.canal
    .on('broadcast', { event: '*' }, msg => distribuir(item.ouvintes, msg.event, msg.payload))
    .subscribe(status => { item.pronto = status === 'SUBSCRIBED' })
}

/** Ouve os eventos `{ nome: fn(payload) }` da mesa. Devolve `{ enviar, parar }`. */
export function ouvirMapa(mesaId, eventos) {
  let item = canais.get(mesaId)
  if (!item) {
    item = { ouvintes: new Set(), canal: null, pronto: false }
    canais.set(mesaId, item)
    montar(mesaId, item).catch(() => {})
  }
  const meus = { ...eventos } // cópia: cada chamada conta uma vez
  item.ouvintes.add(meus)

  return {
    enviar(evento, payload) {
      item.canal?.send({ type: 'broadcast', event: evento, payload })
    },
    parar() {
      if (!item.ouvintes.delete(meus) || item.ouvintes.size) return
      if (canais.get(mesaId) === item) canais.delete(mesaId)
      if (item.canal) supabase.removeChannel(item.canal)
    },
  }
}

/** Para quem manda sem ouvir (página sem mapa): HTTP, sem assinar, e larga o canal. */
export async function enviarAvulso(mesaId, evento, payload) {
  const item = canais.get(mesaId)
  if (item) {
    // o mapa está nesta mesma aba: ele não recebe o próprio envio, então entrega direto
    distribuir(item.ouvintes, evento, payload)
    if (item.pronto) { await item.canal.send({ type: 'broadcast', event: evento, payload }); return }
  }
  await supabase.realtime.setAuth() // o canal é privado: sem o token o envio é recusado
  const canal = criarCanal(mesaId)
  try {
    await canal.httpSend(evento, payload)
  } finally {
    // não derruba o canal compartilhado; e remover um já removido tiraria o novo (mesmo tópico)
    if (canal !== canais.get(mesaId)?.canal && supabase.getChannels().includes(canal)) await supabase.removeChannel(canal)
  }
}

// ── Validação do que chega ────────────────────────────────────────────────
export const idValido = v => typeof v === 'string' && v.length > 0 && v.length <= 64
export const pontoValido = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y)
export const corValida = v => typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v)
