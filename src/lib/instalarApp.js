import { useSyncExternalStore } from 'react'

/**
 * Fase 70 C — instalar o site como app. O evento `beforeinstallprompt` dispara
 * cedo, por isso este módulo é importado no main.jsx e o guarda até alguém usar.
 */

// ponytail: iPad novo se identifica como "Macintosh" (igual a um Mac); só dá para
// separar com checagem de toque, fora do escopo de uma função pura de UA. Cai em 'computador'.
export function plataformaDoAgente(ua = '') {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'computador'
}

export function estaInstalado() {
  if (typeof window === 'undefined') return false
  return !!(window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone)
}

let evento = null
let estado = { disponivel: false, instalado: estaInstalado() }
const ouvintes = new Set()
function mudar(novo) {
  estado = { ...estado, ...novo }
  ouvintes.forEach(f => f())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    evento = e
    mudar({ disponivel: true })
  })
  window.addEventListener('appinstalled', () => {
    evento = null
    mudar({ disponivel: false, instalado: true })
  })
}

async function instalar() {
  if (!evento) return false
  const e = evento
  evento = null
  mudar({ disponivel: false })
  await e.prompt()
  const { outcome } = await e.userChoice
  return outcome === 'accepted'
}

const assinar = f => { ouvintes.add(f); return () => ouvintes.delete(f) }
const foto = () => estado
const fotoServidor = () => SERVIDOR
const SERVIDOR = { disponivel: false, instalado: false }
const ACOES = { instalar }

/** `{ disponivel, instalado, instalar }`. `disponivel` = o navegador tem o prompt guardado. */
export function useInstalarApp() {
  const s = useSyncExternalStore(assinar, foto, fotoServidor)
  return { ...s, ...ACOES }
}
