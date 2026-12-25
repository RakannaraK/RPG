import { t } from '../i18n'
/**
 * Fase 35 — personalização (puro): temas, fontes e limites do áudio enviado.
 * As paletas mexem só no ACENTO: o contraste do texto continua o mesmo, para
 * nenhum tema deixar a leitura ruim.
 */

// F52 — cada tema tem uma "afinidade": a partícula do fundo e a frase que a
// descreve nas preferências. A cor das partículas vem de --energia-* (tokens.css).
export const TEMAS = [
  { id: 'tinta', nome: t('Tinta e Brasa'), amostra: '#2A5FE6', gradiente: 'linear-gradient(135deg, #2A5FE6 0%, #F4F7FC 38%, #E23A4A 66%, #070A12 100%)', cores: ['#7FA6FF', '#FF5468'], particula: 'brasas', energia: t('Brasas azuis e vermelhas sobre tinta preta') },
  { id: 'violeta', nome: t('Violeta'), amostra: '#8B5CF6', cores: ['#A78BFA', '#60A5FA'], particula: 'runas', energia: t('Energia arcana roxa e azulada') },
  { id: 'esmeralda', nome: t('Esmeralda'), amostra: '#10B981', cores: ['#6EE7B7', '#A7F3D0'], particula: 'eter', energia: t('Partículas etéreas flutuando') },
  { id: 'carmim', nome: t('Carmim'), amostra: '#E11D48', cores: ['#FB923C', '#F43F5E'], particula: 'brasas', energia: t('Brasas subindo devagar') },
  { id: 'ambar', nome: t('Âmbar'), amostra: '#F59E0B', cores: ['#FCD34D', '#F59E0B'], particula: 'faiscas', energia: t('Faíscas douradas') },
  { id: 'gelo', nome: t('Gelo'), amostra: '#38BDF8', cores: ['#E0F2FE', '#7DD3FC'], particula: 'neve', energia: t('Poeira congelada e névoa') },
]

export const FONTES = [
  { id: 'padrao', nome: t('Padrão') },
  { id: 'serifada', nome: t('Serifada') },
  { id: 'mono', nome: t('Monoespaçada') },
  { id: 'facil', nome: t('Leitura fácil (mais espaço)') },
]

export const LIMITE_SOM = { segundos: 15, bytes: 1_500_000 }

// F52 — movimento funcional (modal, aba, página) e ambientação (partículas,
// fogo, aura) se desligam em separado. O primeiro de cada lista é o padrão.
export const ANIMACOES = [
  { id: 'completas', nome: t('Completas'), dica: t('Transições de tela, de abas e de janelas.') },
  { id: 'reduzidas', nome: t('Reduzidas'), dica: t('Só um esmaecer curto; nada desliza nem pulsa.') },
  { id: 'desligadas', nome: t('Desligadas'), dica: t('Tudo troca na hora.') },
]
export const EFEITOS = [
  { id: 'auto', nome: t('Automático'), dica: t('Completos em aparelhos bons, sutis em aparelhos fracos.') },
  { id: 'sempre', nome: t('Completos'), dica: t('Partículas, chama arcana e luz ambiente.') },
  { id: 'sutis', nome: t('Sutis'), dica: t('Só brilho e luz, sem nada se mexendo no fundo.') },
  { id: 'desligados', nome: t('Desligados'), dica: t('Fundo liso, sem efeito nenhum.') },
]
export const TAMANHOS_TEXTO = [
  { id: 'normal', nome: t('Normal') },
  { id: 'grande', nome: t('Grande') },
  { id: 'maior', nome: t('Maior') },
]

export const ehTemaValido = id => TEMAS.some(tema => tema.id === id)
export const ehFonteValida = id => FONTES.some(f => f.id === id)
const valido = (lista, id) => lista.some(x => x.id === id)

/** Atributos que o site usa no <html> para aplicar a aparência. O padrão de
 *  cada opção não marca nada (o <html> fica limpo para quem não mexeu). */
export function atributosDeAparencia({ tema, fonte, animacoes, efeitos: escolhido, tamanho_texto, alto_contraste } = {}, aparelho) {
  const efeitos = valido(EFEITOS, escolhido) ? resolverEfeitos(escolhido, aparelho) : 'completos'
  const reduzidos = efeitos !== 'completos' ? efeitos : null
  return {
    'data-tema': ehTemaValido(tema) && tema !== 'violeta' ? tema : null,
    'data-fonte': ehFonteValida(fonte) && fonte !== 'padrao' ? fonte : null,
    'data-animacoes': valido(ANIMACOES, animacoes) && animacoes !== 'completas' ? animacoes : null,
    'data-efeitos': reduzidos,
    // F72 — modo leve no CSS e nos canvas (sem vidro, sem grão, sem enfeite em laço)
    'data-leve': reduzidos ? 'sim' : null,
    'data-tamanho': valido(TAMANHOS_TEXTO, tamanho_texto) && tamanho_texto !== 'normal' ? tamanho_texto : null,
    'data-contraste': alto_contraste === true ? 'alto' : null,
  }
}

/** F72 — máquina fraca: até 4 núcleos ou 4 GB. Sem a informação, conta como boa. */
export const maquinaFraca = (aparelho = globalThis.navigator) => aparelho?.hardwareConcurrency <= 4 || aparelho?.deviceMemory <= 4

/**
 * Nível de efeitos ('completos' | 'sutis' | 'desligados') a partir da preferência gravada.
 * 'auto' ou nada escolhido: o que o aparelho aguenta. Escolha explícita vence.
 * 'completos' gravado também é automático: era o padrão antigo, salvo junto com
 * qualquer outra preferência; quem escolhe os completos hoje grava 'sempre'.
 */
export function resolverEfeitos(valor, aparelho) {
  if (valor === 'sempre') return 'completos'
  if (valor === 'sutis' || valor === 'desligados') return valor
  return maquinaFraca(aparelho) ? 'sutis' : 'completos'
}

/** devicePixelRatio dos canvas: o da tela, até `max` (até 1 no modo leve). */
export function dprDaTela(max) {
  const leve = globalThis.document?.documentElement.hasAttribute('data-leve')
  return Math.min(globalThis.devicePixelRatio || 1, leve ? 1 : max)
}

/**
 * F72 — junta chamadas seguidas e grava só a última, `ms` depois. Todas recebem a
 * mesma promessa; `agora()` grava o pendente na hora (página escondida).
 */
export function criarGravacaoAdiada(gravar, ms = 400) {
  let pendente = null
  function agora() {
    const p = pendente
    if (!p) return
    pendente = null
    clearTimeout(p.timer)
    p.resolve(gravar(...p.args))
  }
  function agendar(...args) {
    if (!pendente) {
      pendente = {}
      pendente.promessa = new Promise(resolve => { pendente.resolve = resolve })
    }
    clearTimeout(pendente.timer)
    pendente.args = args
    pendente.timer = setTimeout(agora, ms)
    return pendente.promessa
  }
  return { agendar, agora }
}

/** Movimento reduzido: pedido do sistema operacional OU escolha da pessoa. */
export const reduzMovimento = (animacoes, sistemaPediu) => !!sistemaPediu || (animacoes != null && animacoes !== 'completas')

/** Partículas no fundo só com efeitos completos e movimento normal. */
export const particulasLigadas = (efeitos, reduzido) => !reduzido && (efeitos == null || efeitos === 'completos')

/**
 * Verifica o arquivo de som antes de enviar.
 * @param arquivo {{ type, size, name }} (File do navegador)
 * @param duracaoSegundos número lido pelo navegador (null = ainda não sei)
 * @returns {{ ok: true } | { ok: false, erro: string }}
 */
export function validarSom(arquivo, duracaoSegundos = null) {
  if (!arquivo) return { ok: false, erro: t('Escolha um arquivo de áudio.') }
  const tipo = String(arquivo.type || '')
  if (!tipo.startsWith('audio/')) return { ok: false, erro: t('O arquivo precisa ser de áudio (mp3, ogg, wav…).') }
  if (Number(arquivo.size) > LIMITE_SOM.bytes) {
    return { ok: false, erro: t('O arquivo tem {tamanho} MB; o limite é {limite} MB.', { tamanho: (arquivo.size / 1_000_000).toFixed(1), limite: (LIMITE_SOM.bytes / 1_000_000).toFixed(1) }) }
  }
  if (duracaoSegundos != null && Number.isFinite(duracaoSegundos) && duracaoSegundos > LIMITE_SOM.segundos + 0.5) {
    return { ok: false, erro: t('O som tem {duracao} s; o limite é {limite} s.', { duracao: duracaoSegundos.toFixed(1), limite: LIMITE_SOM.segundos }) }
  }
  return { ok: true }
}

/** Extensão segura a partir do tipo/nome (para o caminho no Storage). */
export function extensaoDoSom(arquivo) {
  const doNome = String(arquivo?.name || '').match(/\.([a-z0-9]{2,4})$/i)?.[1]
  if (doNome) return doNome.toLowerCase()
  const doTipo = String(arquivo?.type || '').split('/')[1]
  return (doTipo || 'mp3').replace(/[^a-z0-9]/gi, '').slice(0, 4).toLowerCase() || 'mp3'
}

/** Uma mídia de habilidade é som? (se não, tratamos como imagem) */
export const midiaEhSom = url => /\.(mp3|ogg|wav|m4a|aac|opus|webm)(\?|$)/i.test(String(url || ''))
