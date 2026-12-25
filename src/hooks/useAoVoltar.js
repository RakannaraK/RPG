import { useEffect, useRef } from 'react'

/**
 * F72 — chama `fn` quando a pessoa volta para a aba depois de uns segundos fora.
 * Para o que não tem tempo real (membros, papel, sessão encerrada): uma consulta
 * na volta, no lugar de recarregar a página inteira.
 */
export function useAoVoltar(fn) {
  const atual = useRef(fn)
  useEffect(() => { atual.current = fn })
  useEffect(() => {
    let saiu = 0
    const mudou = () => {
      if (document.hidden) saiu = Date.now()
      else if (saiu && Date.now() - saiu > 5000) atual.current()
    }
    document.addEventListener('visibilitychange', mudou)
    return () => document.removeEventListener('visibilitychange', mudou)
  }, [])
}
