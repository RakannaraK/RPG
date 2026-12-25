import { useState, useEffect, useId } from 'react'
import { supabase } from '../lib/supabase'
import { normalizarRolagem, normalizarRolagens } from '../lib/rolagemSegura'

/** F70.B — as 50 rolagens mais recentes da mesa (nova → antiga) + INSERT ao vivo. A RLS decide o que cada um vê. */
export function useRolagensMesa(mesaId) {
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '') // canal único por instância (ver FeedRolagens)
  const [rolagens, setRolagens] = useState([])

  useEffect(() => {
    if (!mesaId) return
    let ativo = true
    let jaConectou = false
    const carregar = () => supabase.from('rolagens').select('*').eq('mesa_id', mesaId)
      .order('created_at', { ascending: false }).limit(50)
      .then(({ data, error }) => { if (ativo && !error) setRolagens(normalizarRolagens(data)) })
    carregar()
    const canal = supabase
      .channel(`chat-rolagens-${mesaId}-${idCanal}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rolagens', filter: `mesa_id=eq.${mesaId}` }, p => {
        const nova = normalizarRolagem(p.new)
        if (nova) setRolagens(prev => (prev.some(r => r.id === nova.id) ? prev : [nova, ...prev.slice(0, 49)]))
      })
      .subscribe(status => {
        if (status !== 'SUBSCRIBED') return
        if (jaConectou) carregar() // RT-05: busca o que passou enquanto caiu
        jaConectou = true
      })
    return () => { ativo = false; supabase.removeChannel(canal) }
  }, [mesaId, idCanal])

  return rolagens
}
