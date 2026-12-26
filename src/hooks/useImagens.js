import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { caminhoNoBucket, redimensionarImagem, extensaoDe } from '../lib/imageUtils'
import { apagarSeSolto, enviarArquivo } from '../lib/enviarArquivo'
import { t } from '../i18n'

export function useImagens(fichaId) {
  const [imagens, setImagens] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchImagens = useCallback(async () => {
    if (!fichaId) return
    setLoading(true)
    setError(null)
    try {
      const { data, error: err } = await supabase
        .from('imagens_ficha')
        .select('*')
        .eq('ficha_id', fichaId)
        .order('created_at', { ascending: true })
      if (err) throw err
      setImagens(data || [])
    } catch (err) {
      setError(err.message || t('Erro ao carregar imagens.'))
    } finally {
      setLoading(false)
    }
  }, [fichaId])

  useEffect(() => { fetchImagens() }, [fetchImagens])

  async function uploadImagem({ donoId, file, tipo, legenda }) {
    const resized = await redimensionarImagem(file)
    const path = `${donoId}/${fichaId}/${Date.now()}.${extensaoDe(resized)}`

    const url = await enviarArquivo('fichas-imagens', path, resized)

    const { data, error: insertErr } = await supabase
      .from('imagens_ficha')
      .insert({
        ficha_id: fichaId,
        url,
        tipo: tipo || 'outro',
        legenda: legenda || null,
      })
      .select()
      .single()
    if (insertErr) throw insertErr

    await fetchImagens()
    return data
  }

  async function deleteImagem(imagem) {
    const { error: dbErr } = await supabase
      .from('imagens_ficha')
      .delete()
      .eq('id', imagem.id)
    if (dbErr) throw dbErr
    // Uma cópia da ficha ou uma publicação pode usar a mesma imagem: aí o arquivo fica.
    // Se a conferência falhar, ele aparece em Preferências → Seus arquivos.
    const caminho = caminhoNoBucket(imagem.url)
    if (caminho) apagarSeSolto(caminho).catch(() => {})

    await fetchImagens()
  }

  return { imagens, loading, error, uploadImagem, deleteImagem, refetch: fetchImagens }
}
