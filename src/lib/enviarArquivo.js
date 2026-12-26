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
        : t('Seu espaço de arquivos está cheio (100 MB). Apague cenas do mapa ou imagens que não usa mais e depois limpe os arquivos sem uso em Preferências.'))
    }
    throw new Error(error.message)
  }
  return supabase.storage.from(bucket).getPublicUrl(caminho).data.publicUrl
}

/**
 * F73 — `{ total, arquivos, sem_uso: [caminhos], sem_uso_total }`. "Sem uso" = o caminho
 * não aparece em nenhuma tabela do site (o banco confere; ver `meus_arquivos`).
 * Com `caminho`, confere só aquele arquivo, mesmo recém-enviado.
 */
export async function meusArquivos(caminho = null) {
  const { data, error } = await supabase.rpc('meus_arquivos', { p_caminho: caminho })
  if (error) throw new Error(error.message)
  return data
}

export async function apagarArquivos(caminhos) {
  const { error } = await supabase.storage.from('fichas-imagens').remove(caminhos)
  if (error) throw new Error(error.message)
}

/** Imagem que a pessoa tirou do site: o arquivo sai na hora, a não ser que outro lugar use o mesmo. */
export async function apagarSeSolto(caminho) {
  const { sem_uso } = await meusArquivos(caminho)
  if (sem_uso.length) await apagarArquivos(sem_uso)
}
