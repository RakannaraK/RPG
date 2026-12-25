/**
 * SEG-03 — `rolagens.resultados` e `resultado_estruturado` são jsonb livre: quem
 * pode rolar grava o que quiser. Toda linha passa por aqui ao ENTRAR na tela.
 */
export const MAX_DADOS = 500

const objeto = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null)
const texto = (v, max = 300) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '')
const textoOuNulo = (v, max) => (v == null ? v : texto(v, max))
const numero = v => ((typeof v === 'number' || typeof v === 'string') && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
const numeros = v => (Array.isArray(v) ? v.slice(0, MAX_DADOS).map(numero).filter(n => n !== null) : [])

function dadosValidos(v) {
  if (!Array.isArray(v)) return []
  return v.slice(0, MAX_DADOS)
    .filter(d => objeto(d) && numero(d.valor) !== null && numero(d.lados) !== null)
    .map(d => ({ ...d, valor: numero(d.valor), lados: numero(d.lados) }))
}

// Troca só as chaves que existem, para quem não mandou continuar sem elas
function limpar(obj, regras) {
  const out = { ...obj }
  for (const [chave, fn] of Object.entries(regras)) if (chave in out) out[chave] = fn(out[chave])
  return out
}

const marcacao = v => (objeto(v) ? { ...v, rotulo: texto(v.rotulo, 100), texto: texto(v.texto) } : null)
const faixa = v => (objeto(v) ? { ...v, rotulo: texto(v.rotulo, 100), texto: texto(v.texto), cor: texto(v.cor, 20) } : null)
const aplicavel = v => (objeto(v) ? { ...v, tipo: texto(v.tipo, 20), valor: numero(v.valor) ?? 0, origem: texto(v.origem, 100) } : null)

export function normalizarRolagem(linha) {
  if (!objeto(linha)) return null
  const res = objeto(linha.resultados)
  const est = objeto(linha.resultado_estruturado)
  return {
    ...linha,
    autor_nome: texto(linha.autor_nome, 80),
    rotulo: textoOuNulo(linha.rotulo),
    notacao: textoOuNulo(linha.notacao),
    total: numero(linha.total) ?? 0,
    resultados: limpar(res || {}, {
      dados: dadosValidos,
      individuais: numeros,
      mantidos: numeros,
      descartados: numeros,
      modificador: v => numero(v) ?? 0,
      percentual: numero,
      total_base: numero,
      skin: v => texto(v, 40),
      som: objeto,
      aplicavel,
    }),
    resultado_estruturado: est && limpar(est, {
      modo: v => texto(v, 20),
      sucessos: v => numero(v) ?? 0,
      valor: v => numero(v) ?? 0,
      alvo: v => numero(v) ?? 0,
      total: v => numero(v) ?? 0,
      qualidade: v => texto(v, 40),
      marcacao,
      faixa,
    }),
  }
}

export const normalizarRolagens = linhas => (Array.isArray(linhas) ? linhas : []).map(normalizarRolagem).filter(Boolean)
