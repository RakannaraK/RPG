import { useState, useEffect, useId } from 'react'
import { supabase } from '../lib/supabase'

/** F70.B — as 50 rolagens mais recentes da mesa (nova → antiga) + INSERT ao vivo. A RLS decide o que cada um vê. */
export function useRolagensMesa(mesaId) {
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '') // canal único por instância (ver FeedRolagens)
  const [rolagens, setRolagens] = useState([])

  useEffect(() => {
    if (!mesaId) return
    let ativo = true
    supabase.from('rolagens').select('*').eq('mesa_id', mesaId)
      .order('created_at', { ascending: false }).limit(50)
      .then(({ data, error }) => { if (ativo && !error) setRolagens(data || []) })
    const canal = supabase
      .channel(`chat-rolagens-${mesaId}-${idCanal}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rolagens', filter: `mesa_id=eq.${mesaId}` }, p => {
        setRolagens(prev => (prev.some(r => r.id === p.new.id) ? prev : [p.new, ...prev.slice(0, 49)]))
      })
      .subscribe()
    return () => { ativo = false; supabase.removeChannel(canal) }
  }, [mesaId, idCanal])

  return rolagens
}
