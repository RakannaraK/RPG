import { fichaValendo } from './transformacao'

/**
 * Fase 72 — linhas cruas do banco que a sessão, o mapa e o combate guardam na
 * memória para aplicar o evento do Realtime sem consultar tudo de novo (puro).
 */

/** Tabelas filhas que entram no card da sessão → colunas lidas. */
export const COLUNAS_FILHAS = {
  habilidades_ficha: '*',
  condicoes_manuais_ficha: 'ficha_id, modificador_id, ativa',
  valores_combate: 'ficha_id, campo_id, valor',
  classes_ficha: 'ficha_id, classe_id, nivel, ordem',
  pools_ficha: 'ficha_id, pool_id, atual',
  slots_ficha: 'ficha_id, circulo, usados',
  itens_ficha: 'id, ficha_id, nome, equipado, durabilidade, modificadores',
  valores_atributos: 'ficha_id, atributo_id, valor',
  trilhas_ficha: '*',
  estados_ficha: 'ficha_id, estado_id, valor',
}
export const TABELAS_FILHAS = Object.keys(COLUNAS_FILHAS)

/**
 * Aplica um evento do Realtime a uma lista de linhas com `id`. Sempre MESCLA:
 * coluna grande que não mudou não vem no evento. Sem mudança, devolve a mesma lista.
 * @param {boolean} inserir — linha desconhecida entra na lista (senão é ignorada)
 */
export function aplicarEvento(linhas, { eventType, new: nova, old: velha }, inserir = false) {
  if (eventType === 'DELETE') {
    return linhas.some(l => l.id === velha?.id) ? linhas.filter(l => l.id !== velha.id) : linhas
  }
  if (!nova?.id) return linhas
  if (linhas.some(l => l.id === nova.id)) return linhas.map(l => (l.id === nova.id ? { ...l, ...nova } : l))
  return inserir ? [...linhas, nova] : linhas
}

// ---- Fichas ----

/** Tabelas em que a pessoa apaga linhas (ou move o item para outra ficha). */
export const TABELAS_QUE_APAGAM = ['itens_ficha', 'habilidades_ficha', 'classes_ficha']

/**
 * O evento de linha apagada não diz de qual ficha ela era. O banco então toca
 * `fichas.updated_at` (gatilho `avisar_ficha_da_saida`): só a data mudou = algo saiu desta ficha.
 */
export const soTocou = (velha, nova) => !!velha && !!nova?.updated_at
  && Object.keys(nova).every(k => k === 'created_at'
    || (k === 'updated_at') === (JSON.stringify(nova[k]) !== JSON.stringify(velha[k])))

/** F31/F33 — criatura do bestiário fica de fora; cópia em jogo e formas entram. Igual ao `.or()` da consulta. */
export const entraNaSessao = f => f?.tipo_ficha !== 'criatura' || !!f.origem_id || !!f.forma_de_id

/** Fichas com card próprio: a forma não tem, ela entra no lugar da dona (F33). */
export const fichasComCard = fichas =>
  fichas.filter(f => (f.tipo_ficha !== 'criatura' || f.origem_id) && !f.forma_de_id)

/** Ids cujas linhas filhas são necessárias: as fichas com card e a forma ativa de cada uma. */
export const idsParaCarregar = fichas =>
  [...new Set(fichasComCard(fichas).flatMap(f => [f.id, f.forma_ativa_id]).filter(Boolean))]

/** As dez tabelas filhas da ficha já chegaram? */
export const temLinhas = linhas => TABELAS_FILHAS.every(tabela => linhas?.[tabela])

/** Alguma ficha necessária (ex.: a forma recém-ativada) ainda está sem as linhas filhas? */
export const faltamLinhas = ({ fichas, porFicha }) => idsParaCarregar(fichas).some(id => !temLinhas(porFicha[id]))

/**
 * Troca as linhas de UMA tabela para as fichas pedidas; as outras fichas mantêm a
 * referência (o card delas é reaproveitado). `linhas` null = a consulta falhou:
 * fica o que já havia.
 */
export function trocarLinhas(porFicha, tabela, ids, linhas) {
  const novo = { ...porFicha }
  for (const id of ids) {
    novo[id] = { ...novo[id], [tabela]: linhas ? linhas.filter(l => l.ficha_id === id) : novo[id]?.[tabela] || [] }
  }
  return novo
}

/** A ficha que monta o card: a forma ativa, assim que as linhas dela chegarem; até lá, a dona. */
export function fichaDoCard(base, { fichas, porFicha }) {
  const f = fichaValendo(base, fichas)
  return temLinhas(porFicha[f.id]) ? f : base
}

// ---- Combate ----

/**
 * Mesma ordem em todas as telas. Inimigos criados juntos têm o mesmo `created_at`,
 * e quem recebe por evento não vê a ordem física do banco: desempata por nome e id.
 */
export const ordenarCombatentes = lista => [...lista].sort((a, b) =>
  (a.ordem || 0) - (b.ordem || 0)
  || new Date(a.created_at) - new Date(b.created_at)
  || String(a.nome).localeCompare(String(b.nome), 'pt', { numeric: true })
  || (a.id < b.id ? -1 : 1))

/** Aplica um evento de `combatentes` ou `condicoes_ativas` ao combate aberto (`{ combatentes, condicoes }`). */
export function aplicarEventoCombate(combate, evento, encontroId) {
  const { combatentes, condicoes } = combate
  const apagou = evento.eventType === 'DELETE'
  if (evento.table === 'combatentes' && (apagou || evento.new?.encontro_id === encontroId)) {
    const lista = aplicarEvento(combatentes, evento, true)
    return lista === combatentes ? combate : { ...combate, combatentes: ordenarCombatentes(lista) }
  }
  if (evento.table === 'condicoes_ativas' && (apagou || combatentes.some(c => c.id === evento.new?.combatente_id))) {
    const lista = aplicarEvento(condicoes, evento, true)
    return lista === condicoes ? combate : { ...combate, condicoes: lista }
  }
  return combate
}
