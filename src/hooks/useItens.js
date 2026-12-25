import { useState, useEffect, useCallback, useId } from 'react'
import { supabase } from '../lib/supabase'
import { t } from '../i18n'

// Inventário, aba Ações e a ficha montam este hook ao mesmo tempo: quem grava avisa os outros.
const EVENTO = 'dp-itens-mudou'

export function useItens(fichaId) {
  const eu = useId()
  const [itens, setItens] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchItens = useCallback(async () => {
    if (!fichaId) return
    setLoading(true)
    setError(null)
    try {
      const { data, error: err } = await supabase
        .from('itens_ficha')
        .select('*')
        .eq('ficha_id', fichaId)
        .order('ordem', { ascending: true })
      if (err) throw err
      setItens(data || [])
    } catch (err) {
      setError(err.message || t('Erro ao carregar itens.'))
    } finally {
      setLoading(false)
    }
  }, [fichaId])

  useEffect(() => { fetchItens() }, [fetchItens])
  useEffect(() => {
    const mudou = e => { if (e.detail.fichaId === fichaId && e.detail.de !== eu) fetchItens() }
    window.addEventListener(EVENTO, mudou)
    return () => window.removeEventListener(EVENTO, mudou)
  }, [fichaId, eu, fetchItens])

  const recarregarTodos = () => {
    window.dispatchEvent(new CustomEvent(EVENTO, { detail: { fichaId, de: eu } }))
    return fetchItens()
  }

  async function createItem(data) {
    const { data: item, error: err } = await supabase
      .from('itens_ficha')
      .insert({ ficha_id: fichaId, ...data })
      .select()
      .single()
    if (err) throw err
    await recarregarTodos()
    return item
  }

  async function updateItem(itemId, data) {
    const { error: err } = await supabase
      .from('itens_ficha')
      .update(data)
      .eq('id', itemId)
    if (err) throw err
    await recarregarTodos()
  }

  async function deleteItem(itemId) {
    const { error: err } = await supabase
      .from('itens_ficha')
      .delete()
      .eq('id', itemId)
    if (err) throw err
    await recarregarTodos()
  }

  return { itens, loading, error, createItem, updateItem, deleteItem, refetch: recarregarTodos }
}
