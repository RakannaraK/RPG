import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { t } from '../i18n'
import { useAoVoltar } from './useAoVoltar'

// BD-10 — os painéis que montam juntos dividem uma consulta por mesa
const VALIDADE = 5000
const EVENTO = 'dp-membros-mudou'
const cache = new Map() // mesaId -> { em, promessa }

export function buscarMembros(mesaId) {
  const salvo = cache.get(mesaId)
  if (salvo && Date.now() - salvo.em < VALIDADE) return salvo.promessa
  const promessa = Promise.resolve(supabase
    .from('membros_mesa')
    .select('usuario_id, role, apelido, avatar_url, usuario:usuario_id (id, username)')
    .eq('mesa_id', mesaId))
    .then(({ data, error }) => {
      if (error) cache.delete(mesaId) // erro não fica guardado
      return data || []
    })
  cache.set(mesaId, { em: Date.now(), promessa })
  return promessa
}

/** Chame depois de mudar membro, papel, apelido ou avatar: todos os painéis abertos buscam de novo. */
export function limparMembros(mesaId) {
  cache.delete(mesaId)
  globalThis.window?.dispatchEvent(new CustomEvent(EVENTO, { detail: mesaId }))
}

/**
 * Membros da mesa com nome de exibição (apelido na mesa > username).
 * @returns {{ membros: {usuario_id, nome, role, avatar_url}[], nomeDe: (id) => string, avatarDe: (id) => string|null, recarregar }}
 */
export function useMembrosMesa(mesaId) {
  const [membros, setMembros] = useState([])

  const carregar = useCallback(async () => {
    if (!mesaId) return
    const data = await buscarMembros(mesaId)
    setMembros(data.map(m => ({
      usuario_id: m.usuario?.id,
      nome: m.apelido || m.usuario?.username || t('Jogador'),
      apelido: m.apelido || null,
      role: m.role,
      avatar_url: m.avatar_url || null,
    })).filter(m => m.usuario_id))
  }, [mesaId])

  useEffect(() => {
    carregar()
    const mudou = e => { if (e.detail === mesaId) carregar() }
    window.addEventListener(EVENTO, mudou)
    return () => window.removeEventListener(EVENTO, mudou)
  }, [carregar, mesaId])

  useAoVoltar(carregar) // entrou gente enquanto a aba estava escondida

  const recarregar = useCallback(() => {
    limparMembros(mesaId)
    return carregar()
  }, [carregar, mesaId])

  const nomeDe = useCallback(
    usuarioId => membros.find(m => m.usuario_id === usuarioId)?.nome || t('Jogador'),
    [membros]
  )

  const avatarDe = useCallback(
    usuarioId => membros.find(m => m.usuario_id === usuarioId)?.avatar_url || null,
    [membros]
  )

  return { membros, nomeDe, avatarDe, recarregar }
}
