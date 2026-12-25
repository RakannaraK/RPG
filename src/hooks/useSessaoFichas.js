import { useState, useEffect, useCallback, useRef, useMemo, useId } from 'react'
import { rotuloDaForma } from '../lib/transformacao'
import {
  COLUNAS_FILHAS, TABELAS_FILHAS, TABELAS_QUE_APAGAM, aplicarEvento, entraNaSessao, faltamLinhas,
  fichaDoCard, fichasComCard, idsParaCarregar, soTocou, trocarLinhas,
} from '../lib/linhasFicha'
import { supabase } from '../lib/supabase'
import { useSistema } from './useSistema'
import { usePools } from './usePools'
import { coletarModificadores, calcularValoresFinais, agregarDefesas, resolverValoresFormula, listarCondicoesManuais } from '../lib/modifierEngine'
import { resolverFaixas } from '../lib/faixas'
import { avaliarFormula } from '../lib/formulaEngine'
import { redimensionar, ordenarExibicao, contarMarcas, tipoMaisSevero } from '../lib/trackEngine'
import { modificadoresDeEstados, mapaEstados, clampEstado, faixaAtivaDoEstado, calorDoEstado } from '../lib/estadosEngine'
import { calcularMaximos, mapaPools, atualDePool } from '../lib/poolEngine'
import { t } from '../i18n'
import { slotsTotais, usadosPorCirculo, slotsDisponiveis, slotsAtivos } from '../lib/slotsEngine'
import { ehCampoDefesa } from '../lib/defesaEngine'

/**
 * Constrói o "card" computado de uma ficha para o painel da sessão, passando os
 * valores pelo motor de modificadores (Fases 9-12). Puro — sem acesso a banco.
 * `linhas`: as linhas das tabelas filhas desta ficha, por tabela.
 */
function construirCard(fichaRow, linhas, sis) {
  const {
    habilidades_ficha: habsRows, condicoes_manuais_ficha: condRows, valores_combate: combateRows,
    classes_ficha: classesRows, pools_ficha: poolsRows, slots_ficha: slotsRows, itens_ficha: itensRows,
    valores_atributos: atributosRows, trilhas_ficha: trilhasRows, estados_ficha: estadosRows,
  } = linhas
  const raca = (sis.racas || []).find(r => r.id === fichaRow.raca_id) || null
  const classe = (sis.classes || []).find(c => c.id === fichaRow.classe_id) || null

  // Fase 19 — multiclasse. Sem linhas em classes_ficha (ficha não migrada ou
  // sistema sem classes), cai no fallback legado: uma classe, nivel da ficha.
  const linhasClasse = [...(classesRows || [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
  const classesDaFicha = linhasClasse
    .map(r => (sis.classes || []).find(c => c.id === r.classe_id))
    .filter(Boolean)
  const classesParaMotor = classesDaFicha.length ? classesDaFicha : (classe ? [classe] : [])
  const nivelTotal = linhasClasse.length
    ? linhasClasse.reduce((s, r) => s + (Number(r.nivel) || 0), 0)
    : (fichaRow.nivel ?? 1)

  // 19.4 — mapa p/ faixas com variável "nivel:<classe>"
  const niveisClasse = {}
  if (linhasClasse.length) {
    for (const r of linhasClasse) {
      const n = Number(r.nivel) || 0
      niveisClasse[r.classe_id] = n
      const c = (sis.classes || []).find(x => x.id === r.classe_id)
      if (c?.nome) niveisClasse[c.nome] = n
    }
  } else if (classe) {
    niveisClasse[classe.id] = nivelTotal
    if (classe.nome) niveisClasse[classe.nome] = nivelTotal
  }

  const habilidadesFicha = (habsRows || []).map(row => ({
    ...row,
    habilidade: (sis.habilidades || []).find(h => h.id === row.habilidade_id) || null,
  }))
  const habilidadesAtivas = new Set(
    habilidadesFicha
      .filter(hf => hf.habilidade && (hf.habilidade.tipo === 'passiva' || hf.ativa === true))
      .map(hf => hf.habilidade.id)
  )
  const condicoesManuais = {}
  for (const r of condRows || []) condicoesManuais[r.modificador_id] = r.ativa === true

  const estadoFicha = {
    vida_atual: fichaRow.hp_atual ?? 0,
    vida_max: fichaRow.hp_maximo ?? 0, // BASE — evita circularidade (igual FichaPage)
    nivel: nivelTotal,
    niveisClasse, // 19.5 — requisito de nível medido pela classe de origem
    habilidadesAtivas,
  }
  // 17.5 — contexto de fórmula de modificador (sem atributos, anti-auto-ref)
  const recursosCtx = {}
  for (const hf of habilidadesFicha) {
    const h = hf.habilidade
    if (h?.recurso_max != null) {
      const v = hf.recurso_atual ?? h.recurso_max
      if (h.recurso_nome) recursosCtx[h.recurso_nome] = v
      if (h.id) recursosCtx[h.id] = v
    }
  }
  // 20.1 — pools: máximo derivado da fórmula (atributos BASE, evita ciclo)
  const poolsSistema = sis.pools || []
  const ctxPools = {
    nivel: nivelTotal,
    niveisClasse,
    formula_proficiencia: sis.formula_proficiencia || '',
    formulaModificador: sis.formula_modificador || '',
    atributos: {},
    vida_atual: fichaRow.hp_atual ?? 0,
    vida_max: fichaRow.hp_maximo ?? 0,
    recursos: recursosCtx,
    pericias: {},
  }
  const { maximos: maximosPools } = calcularMaximos(poolsSistema, ctxPools)
  const poolsMap = mapaPools(poolsSistema, poolsRows || [], maximosPools)
  const poolsCard = poolsSistema
    .filter(p => p.visivel_ficha !== false)
    .map(p => ({
      id: p.id,
      nome: p.nome,
      tipo: p.tipo,
      atual: atualDePool((poolsRows || []).find(l => l.pool_id === p.id), maximosPools[p.id] ?? 0),
      maximo: maximosPools[p.id] ?? 0,
    }))

  // 20.6 — slots por círculo, visíveis ao mestre na sessão (total derivado da grade)
  const configSlotsCard = { slots: sis.slots }
  let slotsCard = []
  if (slotsAtivos(configSlotsCard)) {
    const classesComNivel = linhasClasse.length
      ? linhasClasse
      : (classe ? [{ classe_id: classe.id, nivel: nivelTotal }] : [])
    const totais = slotsTotais(configSlotsCard, classesComNivel)
    const usados = usadosPorCirculo(slotsRows || [])
    const disp = slotsDisponiveis(totais, usados)
    slotsCard = Object.keys(totais).map(Number).sort((a, b) => a - b).map(c => ({
      circulo: c, total: totais[c], disponivel: disp[c],
    }))
  }

  const ctxMod = {
    nivel: nivelTotal,
    niveisClasse,
    formula_proficiencia: sis.formula_proficiencia || '',
    pools: poolsMap,
    vida_atual: fichaRow.hp_atual ?? 0,
    vida_max: fichaRow.hp_maximo ?? 0,
    recursos: recursosCtx,
    pericias: {},
    formulaModificador: (sis.formula_modificador || ''),
  }
  // 24.4 — valores dos estados (linha ausente = inicial) + efeitos por faixa
  const valoresEstados = {}
  for (const r of estadosRows || []) valoresEstados[r.estado_id] = r.valor
  const estadosCfg = sis.estados || []

  // 19.4 — faixa ativa antes das fórmulas (mesma ordem do FichaPage)
  // 24.4 — efeitos dos estados no MESMO pipeline (sem segundo mecanismo)
  const modificadoresAtivos = resolverValoresFormula(
    resolverFaixas(
      [
        ...coletarModificadores({ raca, classes: classesParaMotor, habilidadesFicha, itens: itensRows || [], estadoFicha, condicoesManuais }),
        ...modificadoresDeEstados(estadosCfg, valoresEstados),
      ],
      ctxMod
    ),
    ctxMod
  )

  const baseCombate = {}
  for (const r of combateRows || []) {
    const n = Number(r.valor)
    if (!Number.isNaN(n)) baseCombate[r.campo_id] = n
  }
  const base = { atributos: {}, vida_max: fichaRow.hp_maximo ?? 0, combate: baseCombate }
  const valoresFinais = calcularValoresFinais(base, modificadoresAtivos)
  const defesas = agregarDefesas(modificadoresAtivos)

  // 22.7 — campos de combate CALCULADOS (F17.4) no card da sessão. Precisam dos
  // atributos FINAIS (base + mods), computados à parte (os mods não dependem de
  // campo de combate → sem ciclo). Antes ficavam "—" na sessão (só a ficha
  // computava). Inclui "CA sem armadura" e derivados como "Ações extras".
  const baseAtributos = {}
  for (const r of atributosRows || []) baseAtributos[r.atributo_id] = r.valor ?? 0
  const finaisAttr = calcularValoresFinais({ atributos: baseAtributos, vida_max: 0, combate: {} }, modificadoresAtivos).atributos
  const atributosCtx = {}
  for (const a of sis.atributos || []) {
    const v = finaisAttr[a.id]
    if (v != null) { atributosCtx[a.id] = v; if (a.nome) atributosCtx[a.nome] = v }
  }
  const ctxCalc = { ...ctxMod, atributos: atributosCtx, estados: mapaEstados(estadosCfg, valoresEstados) }
  const camposCombate = sis.campos_combate || []
  const combateCalculado = { ...valoresFinais.combate }
  const derivadosCombate = [] // 22.7 — calculados marcados "exibir no combate"
  for (const campo of camposCombate) {
    if (campo.tipo !== 'calculado' || !campo.formula) continue
    let valor
    try { valor = avaliarFormula(campo.formula, ctxCalc) } catch { valor = null }
    if (valor != null) combateCalculado[campo.id] = valor
    if (campo.exibir_combate) derivadosCombate.push({ id: campo.id, nome: campo.nome, valor })
  }

  // 24.2 — trilhas do card (tamanho pela fórmula com atributos finais; marcas
  // ao vivo via Realtime de trilhas_ficha). trilhaVida = a que substitui a vida.
  const trilhasCard = []
  let trilhaVida = null
  for (const trl of sis.trilhas || []) {
    const row = (trilhasRows || []).find(r => r.trilha_id === trl.id)
    let tamanho
    const f = String(trl.tamanho_formula || '').trim()
    try { tamanho = Math.max(0, Math.floor(avaliarFormula(f, ctxCalc))) }
    catch { tamanho = Math.max(0, Math.floor(Number(f) || 0)) }
    tamanho += Number(row?.tamanho_bonus) || 0 // 25.2 — caixinhas compradas com XP
    const raw = row?.marcas ?? Array(tamanho).fill(null)
    const ajuste = redimensionar(raw, tamanho, trl)
    const marcas = raw.length > tamanho && ajuste.removidas.length > 0 ? raw : ajuste.marcas
    const topo = tipoMaisSevero(trl)
    const cheia = marcas.length > 0 && !!topo && marcas.every(m => m === topo)
    const item = {
      id: trl.id, nome: trl.nome, config: trl, marcas,
      exibicao: ordenarExibicao(marcas, trl),
      cont: contarMarcas(marcas),
      cheiaDoMaior: cheia,
      rotuloCheia: trl.ao_encher_do_maior?.rotulo || null,
      substitui_vida: !!trl.substitui_vida,
    }
    trilhasCard.push(item)
    if (trl.substitui_vida && !trilhaVida) trilhaVida = item
  }

  // 22.7 — interruptores de condição manual (F12) p/ o dono ligar/desligar na
  // sessão (ex: CA situacional 17/19/21). Ativos+inativos, com o delta na CA.
  const caCampo = camposCombate.find(cc => ehCampoDefesa(cc.nome)) || null
  const togglesVistos = new Set()
  const togglesManuais = []
  for (const m of listarCondicoesManuais({ raca, classe, classes: classesParaMotor, habilidadesFicha, itens: itensRows || [], estadoFicha })) {
    const rotulo = (m.condicao_config?.rotulo || '').trim() || t('Condição')
    if (togglesVistos.has(m.id)) continue
    togglesVistos.add(m.id)
    const mexeCa = caCampo && m.tipo === 'combate' && m.alvo === caCampo.id
    togglesManuais.push({
      id: m.id, rotulo,
      ativo: condicoesManuais[m.id] === true,
      caDelta: mexeCa && m.valor != null ? Number(m.valor) : null,
    })
  }

  // Mapa id→nome para rótulos de vantagem/desvantagem
  const nomes = {}
  ;(sis.atributos || []).forEach(a => { if (a?.id) nomes[a.id] = a.nome })
  ;(sis.pericias || []).forEach(p => { if (p?.id) nomes[p.id] = p.nome })

  // Chips de estado: habilidades ativáveis ligadas + condições manuais ativas + vantagens
  const chips = []
  for (const hf of habilidadesFicha) {
    if (hf.habilidade?.tipo === 'ativavel' && hf.ativa === true) {
      const hab = hf.habilidade
      const rec = hab.recurso_max != null ? ` ${hf.recurso_atual ?? hab.recurso_max}/${hab.recurso_max}` : ''
      chips.push({ key: `hab-${hf.id}`, tipo: 'habilidade', label: `${hab.nome}${rec}` })
    }
  }
  const rotulosVistos = new Set()
  for (const m of modificadoresAtivos) {
    if (m.condicao_tipo === 'manual') {
      const rot = (m.condicao_config?.rotulo || '').trim() || t('Condição')
      if (!rotulosVistos.has(rot)) {
        rotulosVistos.add(rot)
        chips.push({ key: `cond-${rot}`, tipo: 'condicao', label: rot })
      }
    }
  }
  const vantVistos = new Set()
  for (const m of modificadoresAtivos) {
    if (m.tipo === 'vantagem' || m.tipo === 'desvantagem') {
      const alvoNome = nomes[m.alvo] || ''
      const label = `${m.tipo === 'vantagem' ? t('Vantagem') : t('Desvantagem')}${alvoNome ? `: ${alvoNome}` : ''}`
      if (!vantVistos.has(label)) {
        vantVistos.add(label)
        chips.push({ key: `vant-${label}`, tipo: m.tipo, label })
      }
    }
  }

  const vidaTempEfetiva = Math.max(
    Number(valoresFinais.vida_temp) || 0,
    Number(fichaRow.vida_temp_atual) || 0
  )

  return {
    id: fichaRow.id,
    ficha: fichaRow,
    nome: fichaRow.nome_personagem,
    imagem: fichaRow.imagem_url,
    nivel: nivelTotal,
    pools: poolsCard, // 20.1 — recursos visíveis ao mestre na sessão
    slots: slotsCard, // 20.6 — slots por círculo, ao vivo
    // 20.5 — tudo que o mestre precisa para cobrar o custo por turno desta ficha
    custosTurno: {
      habilidadesAtivas: habilidadesFicha.filter(hf => hf.ativa === true && hf.habilidade),
      atualPorPool: Object.fromEntries(poolsSistema.map(p => [
        p.id,
        atualDePool((poolsRows || []).find(l => l.pool_id === p.id), maximosPools[p.id] ?? 0),
      ])),
      poolsPorId: Object.fromEntries(poolsSistema.map(p => [p.id, p])),
      contexto: ctxMod,
    },
    racaNome: raca?.nome || fichaRow.raca || null,
    // Multiclasse: "Bárbaro 9 / Paladino 4"; uma classe: só o nome (como antes)
    classeNome: linhasClasse.length > 1
      ? linhasClasse
          .map(r => {
            const c = (sis.classes || []).find(x => x.id === r.classe_id)
            return c ? `${c.nome} ${r.nivel}` : null
          })
          .filter(Boolean)
          .join(' / ')
      : (classesDaFicha[0]?.nome || classe?.nome || fichaRow.classe || null),
    hpAtual: fichaRow.hp_atual ?? 0,
    hpMax: valoresFinais.vida_max,
    hpMaxBase: fichaRow.hp_maximo ?? 0,
    vidaTemp: vidaTempEfetiva,
    trilhas: trilhasCard, // 24.2 — trilhas ao vivo (a substitui_vida troca a barra)
    trilhaVida,
    // 24.4 — estados em destaque, ao vivo no card do mestre
    estados: estadosCfg.filter(e => e.destaque !== false).map(cfg => {
      const v = clampEstado(valoresEstados[cfg.id], cfg)
      return {
        id: cfg.id, nome: cfg.nome, valor: v, max: cfg.max ?? 10,
        calor: calorDoEstado(cfg, v),
        aviso: faixaAtivaDoEstado(cfg, v)?.aviso || null,
      }
    }),
    combate: combateCalculado, // 22.7 — inclui os campos calculados (CA calc./derivados)
    derivadosCombate,          // 22.7 — calculados marcados "exibir no combate"
    togglesManuais,            // 22.7 — interruptores situacionais (ex: CA 17/19/21)
    defesas,
    chips,
    modificadoresAtivos, // 14.6 — para ataques/dano com os buffs ativos
    // F32.5 — habilidades da ficha (com recarga/carga) p/ responder a um ataque
    habilidadesFicha,
  }
}

// Card pronto por conjunto de linhas: sem mudança na ficha, nas linhas nem no
// sistema, o card (e a referência dele) é o mesmo.
const CARDS = new WeakMap()

/** Cards de todas as fichas a partir das linhas guardadas. Puro, fora a memória acima. */
export function montarCards(dados, sis) {
  return fichasComCard(dados.fichas).filter(base => dados.porFicha[base.id]).map(base => {
    // F33 — transformado: o card é montado com a ficha da FORMA, mas guarda
    // o id da dona (combatentes e tokens continuam apontando para ela).
    const f = fichaDoCard(base, dados)
    const linhas = dados.porFicha[f.id]
    const pronto = CARDS.get(linhas)
    if (pronto && pronto.base === base && pronto.f === f && pronto.sis === sis) return pronto.card
    let card = construirCard(f, linhas, sis)
    if (f !== base) card = { ...card, id: base.id, nome: rotuloDaForma(base, dados.fichas), forma: f }
    CARDS.set(linhas, { base, f, sis, card })
    return card
  })
}

const SEM_DADOS = { mesaId: null, fichas: [], porFicha: {}, erro: '' }
const ESPERA_MS = 250
const LIMITE_FILTRO = 100 // o Realtime aceita até 100 valores em `in`

/**
 * Carrega as fichas da mesa e as mantém em dia pelo Realtime, guardando as linhas
 * cruas (F72). Evento de `fichas` já traz o dado: só mescla. Evento de tabela filha
 * junta 250 ms e busca só aquela tabela, só das fichas que mudaram.
 *
 * Cada pedido tem um número, e resposta de pedido velho não passa por cima da de um
 * novo. Evento que chega durante uma carga é reaplicado sobre a resposta dela.
 *
 * @param {(dados: object) => void} aoMudar — recebe { mesaId, fichas, porFicha, erro }
 * @returns {{ recarregar: () => Promise<void>, fechar: () => void }}
 */
export function acompanharFichas(mesaId, idCanal, aoMudar, aoConectar) {
  let vivo = true
  let atual = SEM_DADOS
  let pedido = 0
  let listaLida = 0           // pedido da última lista de fichas lida
  const versoes = {}          // tabela + ficha → pedido que gravou as linhas
  const cargasNoAr = new Set() // uma lista de eventos recebidos por carga em andamento

  const gravar = mudanca => { atual = { ...atual, ...mudanca }; aoMudar(atual) }

  // ---- Consultas ----

  // lote: [[tabela, ids], ...]. Devolve a função que aplica as respostas.
  async function buscarLinhas(lote, meu) {
    const respostas = await Promise.all(lote.map(([tabela, ids]) =>
      supabase.from(tabela).select(COLUNAS_FILHAS[tabela]).in('ficha_id', ids)))
    return porFicha => lote.reduce((acc, [tabela, ids], i) => {
      const { data, error } = respostas[i]
      const valem = ids.filter(id => !(versoes[tabela + id] > meu))
      if (!error) valem.forEach(id => { versoes[tabela + id] = meu })
      return trocarLinhas(acc, tabela, valem, error ? null : data)
    }, porFicha)
  }

  async function recarregarLinhas(lote) {
    const trocar = await buscarLinhas(lote, ++pedido)
    if (vivo) gravar({ porFicha: trocar(atual.porFicha) })
  }

  async function carregarTudo() {
    tudo = false
    sujas.clear()
    const meu = ++pedido
    const chegando = []
    cargasNoAr.add(chegando)
    try {
      const { data, error } = await supabase
        .from('fichas')
        .select('*')
        .eq('mesa_id', mesaId)
        // as criaturas do bestiário nem descem (ver entraNaSessao)
        .or('tipo_ficha.neq.criatura,origem_id.not.is.null,forma_de_id.not.is.null')
        .order('created_at', { ascending: true })
      if (error) throw error
      if (!vivo || meu < listaLida) return
      listaLida = meu
      const lista = () => chegando.reduce((linhas, evento) => aplicarEvento(linhas, evento), data || [])
      const ids = idsParaCarregar(lista())
      ouvirFilhas(ids)
      const trocar = await buscarLinhas(ids.length ? TABELAS_FILHAS.map(tabela => [tabela, ids]) : [], meu)
      if (!vivo || meu < listaLida) return
      // só ficam as linhas de quem está na lista: das outras ninguém mais avisa mudança
      const guardadas = Object.fromEntries(ids.map(id => [id, atual.porFicha[id]]))
      gravar({ mesaId, erro: '', fichas: lista(), porFicha: trocar(guardadas) })
      conferir(chegando)
    } catch (err) {
      // Falha numa recarga de fundo não derruba os cards que já estão na tela.
      if (vivo && atual.mesaId !== mesaId) gravar({ mesaId, erro: err.message || t('Erro ao carregar fichas da sessão.') })
    } finally {
      cargasNoAr.delete(chegando)
    }
  }

  // ---- Espera de 250 ms ----
  let timer = null
  let tudo = false
  const sujas = new Map() // tabela → Set de fichas

  const agendar = () => { timer ??= setTimeout(despachar, ESPERA_MS) }
  const agendarTudo = () => { tudo = true; agendar() }
  const marcar = (tabela, id) => {
    if (!sujas.has(tabela)) sujas.set(tabela, new Set())
    sujas.get(tabela).add(id)
    agendar()
  }
  function despachar() {
    timer = null
    if (tudo) { carregarTudo(); return }
    const lote = [...sujas].map(([tabela, ids]) => [tabela, [...ids]])
    sujas.clear()
    if (lote.length) recarregarLinhas(lote)
  }

  // ---- Eventos ----

  // Ficha nova, ou forma ativada sem as linhas dela na memória: só a carga completa resolve.
  function conferir(eventos) {
    const conhecidas = new Set(atual.fichas.map(f => f.id))
    const nova = eventos.some(e => e.eventType !== 'DELETE' && entraNaSessao(e.new) && !conhecidas.has(e.new?.id))
    if (nova || faltamLinhas(atual)) agendarTudo()
  }

  function receberFicha(evento) {
    cargasNoAr.forEach(lista => lista.push(evento))
    const id = evento.new?.id
    if (atual.porFicha[id] && soTocou(atual.fichas.find(f => f.id === id), evento.new)) {
      TABELAS_QUE_APAGAM.forEach(tabela => marcar(tabela, id))
    }
    const fichas = aplicarEvento(atual.fichas, evento)
    if (fichas !== atual.fichas) gravar({ fichas })
    if (!cargasNoAr.size) conferir([evento]) // com carga no ar, ela confere ao terminar
  }

  // ---- Canais ----
  let principalNoAr = false
  let filhasNoAr = true
  const avisarConexao = () => { if (vivo) aoConectar(principalNoAr && filhasNoAr) }

  // Canal das tabelas filhas: só as fichas desta mesa, refeito quando a lista muda.
  // O anterior sai depois que o novo está no ar, para não haver um vão sem ouvir.
  const canaisFilhas = []
  let ouvidas = []
  let numeroCanal = 0
  function ouvirFilhas(ids) {
    if ([...ids].sort().join() === [...ouvidas].sort().join()) return
    // Ficha nova é gravada em partes (a linha dela e depois as filhas): o que entrou
    // antes de este canal ouvi-la só aparece numa segunda busca. Na abertura não precisa.
    const novas = atual.mesaId ? ids.filter(id => !ouvidas.includes(id)) : []
    ouvidas = ids
    if (!ids.length) {
      canaisFilhas.splice(0).forEach(c => supabase.removeChannel(c))
      filhasNoAr = true // nada a ouvir
      avisarConexao()
      return
    }
    // ponytail: acima de 100 fichas não há filtro; dividir em canais se uma mesa assim ficar lenta
    const filtro = ids.length <= LIMITE_FILTRO ? { filter: `ficha_id=in.(${ids.join(',')})` } : {}
    const canal = supabase.channel(`sessao-linhas-${mesaId}-${idCanal}-${++numeroCanal}`)
    for (const table of TABELAS_FILHAS) {
      canal.on('postgres_changes', { event: '*', schema: 'public', table, ...filtro }, evento => {
        const id = evento.new?.ficha_id
        if (vivo && ids.includes(id)) marcar(table, id)
      })
    }
    canaisFilhas.push(canal)
    let jaConectou = false
    canal.subscribe(status => {
      const posicao = canaisFilhas.indexOf(canal)
      if (!vivo || posicao === -1) return // já foi trocado
      if (status === 'SUBSCRIBED') {
        canaisFilhas.splice(0, posicao).forEach(c => supabase.removeChannel(c))
        if (jaConectou) agendarTudo()
        else novas.forEach(id => TABELAS_FILHAS.forEach(tabela => marcar(tabela, id)))
        jaConectou = true
        filhasNoAr = true
      } else {
        filhasNoAr = false
      }
      avisarConexao()
    })
  }

  let jaConectou = false
  const canalFichas = supabase
    .channel(`sessao-fichas-${mesaId}-${idCanal}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fichas', filter: `mesa_id=eq.${mesaId}` }, evento => {
      if (vivo) receberFicha(evento)
    })
    .subscribe(status => {
      principalNoAr = status === 'SUBSCRIBED'
      if (principalNoAr) {
        // Reconexão: re-sincroniza o estado (pode ter perdido eventos offline)
        if (vivo && jaConectou) agendarTudo()
        jaConectou = true
      }
      avisarConexao()
    })

  carregarTudo()

  return {
    recarregar: carregarTudo,
    fechar() {
      vivo = false
      clearTimeout(timer)
      for (const canal of [canalFichas, ...canaisFilhas]) supabase.removeChannel(canal)
    },
  }
}

/**
 * Fase 13.3 — painel de fichas em tempo real. As linhas cruas ficam guardadas
 * (acompanharFichas) e os cards saem delas pelo motor: mudar o sistema só refaz a
 * conta, não consulta de novo. Antes de o sistema chegar, o card sai sem as regras.
 *
 * @param {string} mesaId
 * @param {object} sistemaBundle — { racas, classes, habilidades, atributos, pericias }
 */
export function useSessaoFichas(mesaId, sistemaBundle) {
  // Nome de canal único por instância: com o mesmo nome o supabase-js devolve o
  // canal já existente e o segundo `.on()` estoura (F34: Escudo + banner na mesma tela).
  const idCanal = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [dados, setDados] = useState(SEM_DADOS)
  const [conectado, setConectado] = useState(false)
  const painelRef = useRef(null)

  useEffect(() => {
    if (!mesaId) return
    const painel = acompanharFichas(mesaId, idCanal, setDados, setConectado)
    painelRef.current = painel
    return painel.fechar
  }, [mesaId, idCanal])

  // Só a primeira carga desta mesa mostra "carregando"; recarga de fundo não pisca a tela.
  const chegou = dados.mesaId === mesaId
  const cards = useMemo(
    () => (chegou ? montarCards(dados, sistemaBundle || {}) : []),
    [chegou, dados, sistemaBundle]
  )
  const refetch = useCallback(async () => { await painelRef.current?.recarregar() }, [])

  return { cards, loading: !chegou, error: chegou ? dados.erro : '', conectado, refetch }
}

/**
 * Sistema da mesa + cards de todas as fichas pelo motor completo. Usado pela
 * sessão (F13) e pelo mapa (F26.2 — vida nos tokens).
 */
export function useCardsDaMesa(mesaId) {
  const { sistema, racas, classes, habilidades, atributos, pericias } = useSistema(mesaId)
  const { pools } = usePools(sistema?.id) // 20.1
  const cl = sistema?.config_layout
  // construirCard lê formula_modificador/formula_proficiencia do bundle — sem elas,
  // as fórmulas do card rodariam sem a regra do sistema.
  const sistemaBundle = useMemo(
    () => ({
      racas, classes, habilidades, atributos, pericias, pools,
      formula_modificador: cl?.formula_modificador || '',
      formula_proficiencia: cl?.formula_proficiencia || '',
      slots: cl?.slots || null,
      campos_combate: cl?.campos_combate || [], // 22.7 — campos calculados no card
      trilhas: cl?.trilhas || [], // 24.2 — trilhas no card
    }),
    [racas, classes, habilidades, atributos, pericias, pools, cl]
  )
  const { cards, loading, error, conectado } = useSessaoFichas(mesaId, sistemaBundle)
  return { sistema, racas, classes, habilidades, atributos, pericias, pools, cards, loading, error, conectado }
}
