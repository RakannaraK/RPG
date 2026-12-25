import { rolarDados } from './dice.js'
import { avaliarFormula } from './formulaEngine.js'
import { t } from '../i18n'

// SEG-14 — mesmos tetos de `rolar_notacao` no banco
const MAX_POR_GRUPO = 200
const MAX_DADOS = 500
const MAX_LADOS = 10000

// Valida a notação completa: um token inicial + zero ou mais tokens com sinal
// Token: grupo de dados (ex: 2d6kh3) ou número plano (ex: 3)
const NOTATION_RE =
  /^[+-]?(\d+d\d+(?:(?:kh|kl)\d+)?|\d+)([+-](\d+d\d+(?:(?:kh|kl)\d+)?|\d+))*$/i

/**
 * Resolve tokens @campo:{id} e @attr:{id} na notação, substituindo-os pelo
 * valor final do motor. Retorna a notação resolvida (string numérica padrão).
 *
 * Uso: armas podem usar "1d8+@campo:{campoId}" para incluir valores dinâmicos.
 * Após resolução a notação fica em formato padrão, ex: "1d8+6".
 *
 * @param {string} notacao
 * @param {{ atributos?: object, combate?: object }} valoresFinais — saída de calcularValoresFinais
 * @returns {string} notação com tokens substituídos por números
 */
export function resolverNotacao(notacao, valoresFinais = {}) {
  if (!notacao) return notacao
  return notacao.replace(/@(campo|attr):([a-zA-Z0-9_-]+)/g, (_, tipo, id) => {
    const val = tipo === 'campo'
      ? (valoresFinais.combate?.[id] ?? 0)
      : (valoresFinais.atributos?.[id] ?? 0)
    const n = Number(val) || 0
    return n >= 0 ? `+${n}` : String(n)
  })
}

// --- Fase 17.2 — notação com variáveis/fórmulas -----------------------------

// Divide a notação em termos de topo por +/- respeitando parênteses (fórmulas
// têm +/- internos que NÃO separam termos).
function dividirTermos(s) {
  const termos = []
  let depth = 0, atual = '', sinal = '+'
  for (const c of s) {
    if (c === '(') { depth++; atual += c }
    else if (c === ')') { depth--; atual += c }
    else if ((c === '+' || c === '-') && depth === 0) {
      if (atual.trim() !== '') termos.push({ sinal, texto: atual.trim() })
      sinal = c
      atual = ''
    } else atual += c
  }
  if (atual.trim() !== '') termos.push({ sinal, texto: atual.trim() })
  return termos
}

const RE_DADO_PAREN = /^\((.+)\)d(\d+)((?:kh|kl)\d+)?$/i // (formula)dN[kh/kl]
const RE_DADO_NUM   = /^\d+d\d+((?:kh|kl)\d+)?$/i         // NdN[kh/kl]
const RE_NUM        = /^\d+(\.\d+)?$/

/**
 * Fase 17.2 — resolve fórmulas/variáveis dentro de uma notação de dado, usando o
 * formulaEngine, e devolve a notação CONCRETA + o detalhamento das substituições.
 *
 *   "4d4+(vitalidade)d3" com Vitalidade 5  →  "4d4+5d3"
 *   "1d8+mod(forca)"     (Força 19, D&D)   →  "1d8+4"
 *
 * Atalho (Fase 17.2): nome solto (não embutido) = atributo. Quantidade de dados:
 * piso, mínimo 0 (0 dados = grupo omitido). Notações sem fórmula passam intactas.
 *
 * @param {string} notacao
 * @param {object} contexto — mesmo do formulaEngine (atributos, nivel, ...)
 * @returns {{ notacao: string, substituicoes: Array<{expr,valor,tipo}> }}
 */
export function resolverNotacaoFormula(notacao, contexto = {}) {
  if (!notacao || typeof notacao !== 'string') return { notacao, substituicoes: [] }
  const ctx = { ...contexto, _nomeSoltoEhAtributo: true }
  const substituicoes = []
  const partes = [] // { sinal, texto }

  for (const tm of dividirTermos(notacao.trim())) {
    let m
    if ((m = tm.texto.match(RE_DADO_PAREN))) {
      const formula = m[1].trim()
      const lados = m[2]
      const keep = m[3] || ''
      const qtd = Math.max(0, Math.floor(avaliarFormula(formula, ctx)))
      substituicoes.push({ expr: formula, valor: qtd, tipo: 'quantidade' })
      if (qtd > 0) partes.push({ sinal: tm.sinal, texto: `${qtd}d${lados}${keep}` })
      // qtd 0 → grupo ignorado
    } else if (RE_DADO_NUM.test(tm.texto) || RE_NUM.test(tm.texto)) {
      partes.push({ sinal: tm.sinal, texto: tm.texto })
    } else {
      // termo é uma fórmula (modificador plano)
      const n = Math.floor(avaliarFormula(tm.texto, ctx))
      substituicoes.push({ expr: tm.texto, valor: n, tipo: 'modificador' })
      const net = (tm.sinal === '-' ? -1 : 1) * n
      partes.push({ sinal: net < 0 ? '-' : '+', texto: String(Math.abs(net)) })
    }
  }

  let out = ''
  partes.forEach((p, i) => {
    out += i === 0 && p.sinal === '+' ? p.texto : `${p.sinal}${p.texto}`
  })
  return { notacao: out, substituicoes }
}

/**
 * Valida se uma string é uma notação de dados reconhecida.
 * Case-insensitive. Retorna true/false.
 */
export function validarNotacao(notacao) {
  // quem valida aqui rola em seguida: o que o parser recusa (dados demais, kh impossível) também não vale
  try { parseNotacao(notacao); return true } catch { return false }
}

/**
 * Interpreta uma notação e retorna a estrutura parseada (sem rolar).
 * Ex: "2d6+3"  → { grupos: [{qtd:2, lados:6, keep:null}], modificador:3 }
 * Ex: "4d6kh3" → { grupos: [{qtd:4, lados:6, keep:{tipo:'kh',n:3}}], modificador:0 }
 * Lança Error se a notação for inválida.
 */
export function parseNotacao(notacao) {
  if (typeof notacao !== 'string' || !NOTATION_RE.test(notacao.trim())) {
    throw new Error(t('Notação inválida: "{notacao}"', { notacao }))
  }

  const n = notacao.trim().toLowerCase()
  const grupos = []
  let modificador = 0

  // Extrai tokens assinados um a um
  const tokenRe = /([+-]?)(\d+d\d+(?:(?:kh|kl)\d+)?|\d+)/gi
  let match
  while ((match = tokenRe.exec(n)) !== null) {
    const sign = match[1] === '-' ? -1 : 1
    const token = match[2]

    if (token.includes('d')) {
      // Grupo de dados: Xd Y[khZ|klZ]
      const m = token.match(/^(\d+)d(\d+)(?:(kh|kl)(\d+))?$/)
      const qtd = parseInt(m[1])
      const lados = parseInt(m[2])
      const keepTipo = m[3] || null
      const keepN = m[4] ? parseInt(m[4]) : null

      if (qtd < 1 || qtd > MAX_POR_GRUPO) throw new Error(t('Quantidade de dados inválida: {qtd}', { qtd }))
      if (lados < 2 || lados > MAX_LADOS) throw new Error(t('Número de lados inválido: {lados}', { lados }))
      if (keepN !== null) {
        if (keepN <= 0 || keepN > qtd)
          throw new Error(t('kh/kl inválido: não é possível manter {keepN} de {qtd} dados', { keepN, qtd }))
      }

      grupos.push({
        qtd,
        lados,
        keep: keepTipo ? { tipo: keepTipo, n: keepN } : null,
      })
    } else {
      // Modificador plano
      modificador += sign * parseInt(token)
    }
  }

  if (grupos.reduce((s, g) => s + g.qtd, 0) > MAX_DADOS) {
    throw new Error(t('Dados demais numa rolagem só (máximo 500).'))
  }

  if (grupos.length === 0) {
    throw new Error(t('A notação deve conter pelo menos um grupo de dados'))
  }

  return { grupos, modificador, notacaoNormalizada: n }
}

/**
 * Rola uma notação e retorna o resultado completo.
 * Retorna:
 * {
 *   notacao: "2d6+3",
 *   individuais: [4, 6],   // cada dado rolado (antes de kh/kl)
 *   mantidos: [4, 6],      // após aplicar kh/kl
 *   descartados: [],        // dados removidos por kh/kl
 *   modificador: 3,
 *   total: 13
 * }
 */
export function rolarNotacao(notacao) {
  const { grupos, modificador, notacaoNormalizada } = parseNotacao(notacao)

  const individuais = []
  const mantidos = []
  const descartados = []
  // {lados, valor, descartado} por dado — usado pelo Dice3D
  const dados = []

  for (const grupo of grupos) {
    const rolls = rolarDados(grupo.qtd, grupo.lados)
    individuais.push(...rolls)

    if (grupo.keep) {
      // Rastreia por índice para lidar corretamente com valores duplicados
      const indexed = rolls.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v)
      const n = grupo.keep.n
      const mantidosIdx = new Set()

      if (grupo.keep.tipo === 'kh') {
        indexed.slice(indexed.length - n).forEach(x => { mantidosIdx.add(x.i); mantidos.push(x.v) })
        indexed.slice(0, indexed.length - n).forEach(x => descartados.push(x.v))
      } else {
        indexed.slice(0, n).forEach(x => { mantidosIdx.add(x.i); mantidos.push(x.v) })
        indexed.slice(n).forEach(x => descartados.push(x.v))
      }

      rolls.forEach((v, i) => dados.push({ lados: grupo.lados, valor: v, descartado: !mantidosIdx.has(i) }))
    } else {
      mantidos.push(...rolls)
      rolls.forEach(v => dados.push({ lados: grupo.lados, valor: v, descartado: false }))
    }
  }

  const soma = mantidos.reduce((s, v) => s + v, 0)
  const total = soma + modificador

  return {
    notacao: notacaoNormalizada,
    individuais,
    mantidos,
    descartados,
    modificador,
    total,
    dados, // [{lados, valor, descartado}] — um objeto por dado rolado
  }
}
