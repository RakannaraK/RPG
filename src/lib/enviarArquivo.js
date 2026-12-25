import { supabase } from './supabase'
import { t } from '../i18n'

/**
 * Fase 72 — todo upload passa aqui. Os caminhos mudam a cada envio (data ou uuid),
 * então o navegador pode guardar por um ano. Devolve a URL pública.
 */
export async function enviarArquivo(bucket, caminho, blob, opcoes) {
  const { error } = await supabase.storage.from(bucket)
    .upload(caminho, blob, { contentType: blob.type, cacheControl: '31536000', ...opcoes })
  if (error) {
    // cota por pessoa e convidado barrado são políticas de RLS: o storage só devolve a mensagem crua
    if (/row-level security/i.test(error.message)) {
      const { data } = await supabase.auth.getSession()
      throw new Error(data.session?.user?.is_anonymous
        ? t('Convidado não envia arquivos. Crie uma conta para enviar.')
        : t('Seu espaço de arquivos está cheio (100 MB). Apague cenas do mapa ou imagens da galeria das fichas para enviar novas.'))
    }
    throw new Error(error.message)
  }
  return supabase.storage.from(bucket).getPublicUrl(caminho).data.publicUrl
}
