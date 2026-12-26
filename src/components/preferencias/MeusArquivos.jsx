import { useState } from 'react'
import { apagarArquivos, meusArquivos } from '../../lib/enviarArquivo'
import { useConfirmar } from '../ui/Confirmar'
import { useToast } from '../ui/Toast'
import Botao from '../ui/Botao'
import { locale, t, tn } from '../../i18n'

const mb = bytes => (bytes / 1048576).toLocaleString(locale(), { maximumFractionDigits: 1 })

/** F73 — quanto a pessoa ocupa e um botão para apagar o que ninguém usa. Só confere quando ela pede. */
export default function MeusArquivos() {
  const { confirmar } = useConfirmar()
  const toast = useToast()
  const [uso, setUso] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  async function rodar(fn) {
    setErro('')
    setOcupado(true)
    try { await fn() } catch (err) { setErro(err.message || t('Não foi possível conferir seus arquivos.')) }
    setOcupado(false)
  }

  const conferir = () => rodar(async () => setUso(await meusArquivos()))

  async function limpar() {
    if (!(await confirmar({
      titulo: t('Apagar os arquivos sem uso?'),
      mensagem: tn(uso.sem_uso.length, '{n} arquivo que não aparece em nenhuma ficha, mapa, cinemática, verbete ou publicação do site.', '{n} arquivos que não aparecem em nenhuma ficha, mapa, cinemática, verbete ou publicação do site.'),
      detalhe: t('Não dá para desfazer. Fichas que você exportou para o computador perdem essas imagens.'),
      confirmar: t('Apagar'), perigo: true,
    }))) return
    await rodar(async () => {
      const agora = await meusArquivos() // confere de novo: algo pode ter passado a ser usado desde a lista
      const solto = agora.sem_uso.filter(c => uso.sem_uso.includes(c))
      if (solto.length) await apagarArquivos(solto)
      setUso(await meusArquivos())
      toast.ok(t('Arquivos sem uso apagados'))
    })
  }

  return (
    <div className="space-y-2">
      {uso && (
        <p className="text-sm text-ink" role="status">
          {tn(uso.arquivos, 'Você usa {mb} MB em {n} arquivo.', 'Você usa {mb} MB em {n} arquivos.', { mb: mb(uso.total) })}{' '}
          <span className="text-ink-dim">
            {uso.sem_uso.length
              ? tn(uso.sem_uso.length, '{n} está sem uso ({mb} MB).', '{n} estão sem uso ({mb} MB).', { mb: mb(uso.sem_uso_total) })
              : t('Nenhum está sem uso. Os enviados nas últimas 24 horas não entram nessa conta.')}
          </span>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Botao type="button" onClick={conferir} disabled={ocupado}>{ocupado ? t('Conferindo…') : uso ? t('Conferir de novo') : t('Conferir meus arquivos')}</Botao>
        {uso?.sem_uso.length > 0 && <Botao type="button" variante="perigo" onClick={limpar} disabled={ocupado}>{t('Apagar os sem uso')}</Botao>}
      </div>
      {erro && <p className="aviso-erro" role="alert">{erro}</p>}
    </div>
  )
}
