import { useState, useEffect, useCallback, useRef } from 'react'
import { ouvirMapa, enviarAvulso } from '../lib/canalMapa'

const VIDA_MS = 3000
const MAX_SIMULTANEOS = 8

/**
 * Fase 59 — efeitos de ação (só broadcast, nada gravado).
 * Vai pelo canal privado do mapa (`lib/canalMapa.js`): páginas diferentes precisam se ouvir.
 * O que chega é não confiável: aqui só se guarda o que tem cara de objeto; `resolverVfx` normaliza.
 */
export function useVfxMapa(mesaId) {
  const [eventos, setEventos] = useState([]) // { id, evento, em }
  const canalRef = useRef(null)

  const mostrar = useCallback(evento => {
    if (!evento || typeof evento !== 'object' || Array.isArray(evento)) return
    const id = crypto.randomUUID()
    // teto de simultâneos: o excedente é ignorado (protege contra enxurrada)
    setEventos(prev => (prev.length >= MAX_SIMULTANEOS ? prev : [...prev, { id, evento, em: Date.now() }]))
    setTimeout(() => setEventos(p => (p.some(e => e.id === id) ? p.filter(e => e.id !== id) : p)), VIDA_MS)
  }, [])

  useEffect(() => {
    if (!mesaId) return
    const canal = ouvirMapa(mesaId, { vfx: mostrar })
    canalRef.current = canal
    return () => {
      canalRef.current = null
      canal.parar()
      setEventos([])
    }
  }, [mesaId, mostrar])

  const disparar = useCallback(evento => {
    mostrar(evento)
    canalRef.current?.enviar('vfx', evento)
  }, [mostrar])

  return { eventos, disparar }
}

/** Para página que não mostra o mapa: manda por HTTP, sem assinar, e larga o canal. */
export async function enviarVfx(mesaId, evento) {
  await enviarAvulso(mesaId, 'vfx', evento)
}
