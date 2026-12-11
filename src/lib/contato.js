/**
 * F69 — canais de contato do site (Discord e e-mail). O dono configura no Render,
 * em Environment: VITE_DISCORD_URL (convite https://discord.gg/…) e VITE_CONTATO_EMAIL.
 * Sem valor válido, o link correspondente simplesmente não aparece.
 */
export function lerContato(env = import.meta.env) {
  const d = String(env.VITE_DISCORD_URL || '').trim()
  const e = String(env.VITE_CONTATO_EMAIL || '').trim()
  const discord = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]{2,64}$/.test(d) ? d : null
  const email = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,}$/i.test(e) ? e : null
  return { discord, email, link: discord || (email ? `mailto:${email}` : null) }
}

export const CONTATO = lerContato()
