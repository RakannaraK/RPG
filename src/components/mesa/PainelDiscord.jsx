import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { webhookDiscordValido } from '../../lib/discord'
import { useConfirmar } from '../ui/Confirmar'
import Botao from '../ui/Botao'
import CabecalhoSecao from '../ui/CabecalhoSecao'
import { t } from '../../i18n'

const INP = 'campo !min-h-0 !py-1.5'

/**
 * Fase 71 — (só quem gere) manda cada rolagem da mesa para um canal do Discord
 * por webhook. Quem envia é o banco; o link só o gestor lê.
 */
export default function PainelDiscord({ mesaId }) {
  const { confirmar } = useConfirmar()
  const [salvo, setSalvo] = useState(undefined) // undefined = carregando, null = sem link
  const [url, setUrl] = useState('')
  const [ativo, setAtivo] = useState(true)
  const [indisponivel, setIndisponivel] = useState(false)
  const [ocupado, setOcupado] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    let vivo = true
    supabase.from('webhooks_mesa').select('url, ativo').eq('mesa_id', mesaId).maybeSingle()
      .then(({ data, error }) => {
        if (!vivo) return
        if (error) { setIndisponivel(true); return }
        setSalvo(data || null)
        setUrl(data?.url || '')
        setAtivo(data ? data.ativo : true)
      })
    return () => { vivo = false }
  }, [mesaId])

  if (indisponivel || salvo === undefined) return null

  async function acao(chave, fn) {
    setOcupado(chave); setErro(''); setAviso('')
    try { await fn() } catch (e) { setErro(e.code === '23514' ? t('Esse link não é de um webhook do Discord.') : e.message) } finally { setOcupado('') }
  }

  function salvar(e) {
    e.preventDefault()
    const limpo = url.trim()
    if (!webhookDiscordValido(limpo)) { setErro(t('Esse link não é de um webhook do Discord.')); return }
    acao('salvar', async () => {
      const { error } = await supabase.from('webhooks_mesa')
        .upsert({ mesa_id: mesaId, url: limpo, ativo, atualizado_em: new Date().toISOString() }, { onConflict: 'mesa_id' })
      if (error) throw error
      setSalvo({ url: limpo, ativo }); setUrl(limpo)
      setAviso(t('Salvo.'))
    })
  }

  function testar() {
    acao('testar', async () => {
      const { data, error } = await supabase.rpc('testar_webhook_mesa', { p_mesa_id: mesaId })
      if (error) throw error
      if (data) setAviso(t('Mensagem enviada. Confira o canal.'))
      else setErro(t('Salve um link primeiro.'))
    })
  }

  async function remover() {
    if (!await confirmar({ titulo: t('Remover o webhook?'), mensagem: t('As rolagens deixam de ir para o Discord.'), confirmar: t('Remover') })) return
    acao('remover', async () => {
      const { error } = await supabase.from('webhooks_mesa').delete().eq('mesa_id', mesaId)
      if (error) throw error
      setSalvo(null); setUrl(''); setAtivo(true)
      setAviso(t('Webhook removido.'))
    })
  }

  return (
    <section className="rounded-xl border border-border bg-raised p-5 space-y-3" aria-labelledby="titulo-discord">
      <CabecalhoSecao nivel={3} titulo={<span id="titulo-discord">{t('Rolagens no Discord')}</span>} descricao={t('Cada rolagem da mesa aparece num canal do seu servidor.')} />
      <ol className="list-decimal pl-5 text-ink-dim text-xs space-y-0.5">
        <li>{t('No Discord, edite o canal e abra Integrações → Webhooks.')}</li>
        <li>{t('Clique em Novo webhook e depois em Copiar URL do webhook.')}</li>
        <li>{t('Cole o link aqui e salve.')}</li>
      </ol>
      <form onSubmit={salvar} className="space-y-2">
        <label htmlFor="discord-url" className="block text-ink-dim text-xs">{t('Link do webhook')}</label>
        <input id="discord-url" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://discord.com/api/webhooks/…" autoComplete="off" spellCheck={false} className={`${INP} w-full font-mono text-xs`} />
        <label className="flex items-center gap-2 text-sm text-ink min-h-[24px]">
          <input type="checkbox" checked={ativo} onChange={e => setAtivo(e.target.checked)} className="accent-accent-500" /> {t('Enviar rolagens')}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Botao type="submit" variante="primario" tamanho="sm" disabled={!!ocupado}>{ocupado === 'salvar' ? t('Salvando…') : t('Salvar')}</Botao>
          {salvo && <Botao variante="secundario" tamanho="sm" disabled={!!ocupado} onClick={testar}>{ocupado === 'testar' ? t('Enviando…') : t('Mandar teste')}</Botao>}
          {salvo && <Botao variante="fantasma" tamanho="sm" disabled={!!ocupado} onClick={remover}>{t('Remover')}</Botao>}
        </div>
      </form>
      <p className="text-ink-dim text-xs min-h-[1rem]" aria-live="polite">{aviso}</p>
      {erro && <p className="text-harm text-xs" role="alert">{erro}</p>}
    </section>
  )
}
