import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { t } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { useMapas } from '../hooks/useMapas'
import { useTokensMapa } from '../hooks/useTokensMapa'
import { useDesenhosMapa } from '../hooks/useDesenhosMapa'
import { useCardsDaMesa } from '../hooks/useSessaoFichas'
import { useSessoes } from '../hooks/useSessoes'
import { useEncontro } from '../hooks/useEncontro'
import { useAvancarTurno } from '../hooks/useAvancarTurno'
import { useAplicarHp } from '../hooks/useAplicarHp'
import { ordenarPorIniciativa } from '../lib/iniciativa'
import { alvosNaArea } from '../lib/alvosCombate'
import { adicionarOpNevoa, espalhar, normalizarGrade, normalizarNevoa, pontoRevelado, tokenVisivelParaJogador } from '../lib/mapaEngine'
import { alcasDaAtmosfera, atualizarEfeito, atualizarFonte, colocarNoMapa, normalizarAtmosfera } from '../lib/atmosfera'
import AlcasAtmosfera from '../components/mapa/AlcasAtmosfera'
import { fontesDeLuz } from '../lib/luzMapa'
import { resolverVfx } from '../lib/vfx'
import { particulasLigadas } from '../lib/personalizacao'
import { usePreferencias } from '../context/PreferenciasContext'
import { useExtensoesMesa } from '../hooks/useExtensoesMesa'
import { useVfxMapa } from '../hooks/useVfxMapa'
import CapturaMapa from '../components/mapa/CapturaMapa'
import CamadaAtmosfera from '../components/mapa/CamadaAtmosfera'
import CamadaLuz from '../components/mapa/CamadaLuz'
import CamadaVfx from '../components/mapa/CamadaVfx'
import BarraVfx from '../components/mapa/BarraVfx'
import PainelAtmosfera from '../components/mapa/PainelAtmosfera'
import ModalExtensoes from '../components/mapa/ModalExtensoes'
import MapaVisor from '../components/mapa/MapaVisor'
import PainelCenas from '../components/mapa/PainelCenas'
import PainelTokens from '../components/mapa/PainelTokens'
import InvocarBestiario from '../components/bestiario/InvocarBestiario'
import CamadaTokens, { MenuToken } from '../components/mapa/CamadaTokens'
import { BarraNevoa, CamadaNevoa, EditorNevoa } from '../components/mapa/Nevoa'
import { BarraParedes, CamadaVisao, EditorParedes, ParedesGestor } from '../components/mapa/Paredes'
import {
  adicionarSegmento, alternarPorta, bloqueios, caminhoVisivel, definirVisaoAtiva, enxerga, limparParedes,
  normalizarParedes, removerSegmento,
} from '../lib/visao'
import {
  BarraDesenho, BarraFerramentas, CamadaDesenhos, CamadaPings, CamadaReguas, EditorDesenho, EditorPing, EditorRegua,
} from '../components/mapa/Desenhos'
import { BarraArea, CamadaArea } from '../components/mapa/CamadaArea'
import { GavetaFicha, MenuCamadas, PainelCombateMapa, PainelRolagens } from '../components/mapa/PainelMesa'
import PainelChat from '../components/mesa/PainelChat'
import PainelNotas from '../components/mesa/PainelNotas'
import { useChatMesa } from '../hooks/useChatMesa'
import { podeEditarFicha } from '../lib/permissoesFicha'
import Ilustra from '../components/arte/Ilustra'
import TrilhaMesa from '../components/mesa/TrilhaMesa'
import XCard from '../components/mesa/XCard'
import { ehCampoDefesa } from '../lib/defesaEngine'

const BTN_ICONE = 'h-9 min-w-9 px-2 rounded-lg text-sm transition-colors'
const telaCheiaDisponivel = typeof document !== 'undefined' && document.fullscreenEnabled

// Camadas visíveis: preferência de cada pessoa, lembrada neste navegador.
// "Ver como jogador" não é lembrado (surpreenderia na próxima visita).
const CAMADAS_PADRAO = { grade: true, desenhos: true, tokens: true, efeitos: true, som: true, comoJogador: false }
function lerCamadas() {
  try { return { ...CAMADAS_PADRAO, ...JSON.parse(localStorage.getItem('mapa-camadas') || '{}'), comoJogador: false } }
  catch { return CAMADAS_PADRAO }
}

// F63 — origens da visão viajam como texto "x,y|x,y" para o useMemo só refazer quando algo se mexe
const chaveDasOrigens = (tokens, isGestor, cardsPorFicha) => tokens
  .filter(tt => (isGestor ? !!tt.ficha_id && cardsPorFicha[tt.ficha_id]?.ficha?.tipo_ficha !== 'criatura' : tt.meu))
  .map(tt => `${tt.x},${tt.y}`).join('|')
// F63 — um recorte de luz por fonte; `chave` = "id,x,y,raio|…" (ids de fonte não têm vírgula nem barra)
const recortesDasFontes = (chave, blocos, dims) => Object.fromEntries(chave.split('|').filter(Boolean).map(s => {
  const [id, x, y] = s.split(',')
  return [id, caminhoVisivel(Number(x), Number(y), blocos, dims)]
}))
const origensDaChave =chave => (chave ? chave.split('|').map(s => { const [x, y] = s.split(',').map(Number); return { x, y } }) : [])

/** Vida exibida no token: ficha (motor da sessão, ou caixinhas livres da trilha) ou combatente. */
function vidaDoToken(card, combatente, verTudo) {
  if (card?.trilhaVida) {
    const m = card.trilhaVida.marcas || []
    return m.length ? { atual: m.filter(x => x == null).length, max: m.length, temp: 0 } : null
  }
  const max = card ? card.hpMax || card.hpMaxBase || 0 : 0
  if (card && max > 0) return { atual: card.hpAtual ?? 0, max, temp: card.vidaTemp || 0 }
  // Vida de inimigo/NPC só para o mestre
  if (combatente && !combatente.ficha_id && verTudo && combatente.hp_maximo > 0) {
    return { atual: combatente.hp_atual ?? 0, max: combatente.hp_maximo, temp: 0 }
  }
  return null
}

/**
 * Fase 26 — mesa virtual (mapa) em tela cheia.
 *  26.1 cenas, pan/zoom, grade · 26.2 tokens · 26.3 névoa · 26.4 desenho, régua, ping
 *  26.5 painel da mesa (rolagens, combate, ficha), camadas por pessoa
 */
export default function MapaPage() {
  const { id: mesaId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const voltarPara = location.state?.voltar || `/mesa/${mesaId}`
  const meuId = session?.user?.id

  const [isGestor, setIsGestor] = useState(false)
  const [papel, setPapel] = useState(null) // role em membros_mesa (espectador não desenha nem rola)
  const [papelCarregado, setPapelCarregado] = useState(false)
  const { mapas, ativo, loading, indisponivel, criar, ativar, atualizar, remover } = useMapas(mesaId)

  const [vistaId, setVistaId] = useState(null)
  const [painel, setPainel] = useState(null) // 'cenas' | 'tokens' | 'atmosfera' | 'rolagens' | 'chat' | 'notas' | 'combate' | 'ficha'
  const chat = useChatMesa(mesaId, meuId) // F29.2
  const [fichaAberta, setFichaAberta] = useState(null)
  const [camadas, setCamadasEstado] = useState(lerCamadas)
  const [menuCamadas, setMenuCamadas] = useState(false)
  const [chaveEnquadrar, setChaveEnquadrar] = useState(0)
  const [rascunho, setRascunho] = useState({ cenaId: null, grade: null })
  const [selecionadoId, setSelecionadoId] = useState(null)
  const visorApi = useRef(null)
  const [ferramenta, setFerramenta] = useState('mover') // 'mover' | 'desenho' | 'regua' | 'ping' | 'nevoa' | 'efeito'
  const [configDesenho, setConfigDesenho] = useState({ forma: 'livre', cor: '#FBBF24', espessura: 4 })
  const [rascunhoDesenho, setRascunhoDesenho] = useState(null)
  const [configNevoa, setConfigNevoa] = useState({ modo: 'revelar', forma: 'ret', raio: null })
  const [rascunhoNevoa, setRascunhoNevoa] = useState(null)
  const [nevoaLocal, setNevoaLocal] = useState(null) // { cenaId, nevoa } — cópia otimista enquanto grava
  const seqNevoa = useRef(0)
  const [aviso, setAviso] = useState('')
  // F53 — área circular de uma habilidade: { raio (na unidade da grade), centro } enquanto se marca
  const [area, setArea] = useState(null)
  const [alvosArea, setAlvosArea] = useState([])
  // F57 — atmosfera (otimista, grava com atraso), "colocar no mapa", efeito de ação
  const [atmLocal, setAtmLocal] = useState(null) // { cenaId, atmosfera }
  const gravandoAtm = useRef(null) // { timer, cenaId, nova }
  // F63 — paredes e linha de visão (otimista, grava com atraso como a atmosfera)
  const [parLocal, setParLocal] = useState(null) // { cenaId, paredes }
  const gravandoPar = useRef(null) // { timer, cenaId, nova }
  const [modoParede, setModoParede] = useState('parede') // 'parede' | 'porta'
  const [selParede, setSelParede] = useState(null)
  const [colocando, setColocando] = useState(null)
  const [extAberto, setExtAberto] = useState(false)
  const [efeitoEscolhido, setEfeitoEscolhido] = useState(null)
  const { preferencias, efeitos: nivelEfeitos, reduzido } = usePreferencias()
  const ext = useExtensoesMesa(mesaId)
  const efeitos = ext.conteudo.efeitos
  const vfx = useVfxMapa(mesaId)

  // Gestor = criador OU co-mestre (mesmo critério da SessaoPage, F16.5)
  useEffect(() => {
    let cancelado = false
    async function carregar() {
      const { data: mesa } = await supabase.from('mesas').select('criador_id').eq('id', mesaId).maybeSingle()
      const { data: membro } = await supabase
        .from('membros_mesa').select('role')
        .eq('mesa_id', mesaId).eq('usuario_id', session.user.id)
        .maybeSingle()
      const gestor = mesa?.criador_id === session.user.id || membro?.role === 'co-mestre'
      if (!cancelado) {
        setIsGestor(gestor)
        setPapel(membro?.role || null)
        setPapelCarregado(true)
        if (gestor) setPainel(p => p ?? 'cenas')
      }
    }
    if (session) carregar()
    return () => { cancelado = true }
  }, [mesaId, session])

  // Atalhos: V mover · D desenhar · R régua · P ping · N névoa · E efeito · W paredes · Esc volta a mover.
  useEffect(() => {
    const atalhos = { v: 'mover', d: 'desenho', r: 'regua', p: 'ping', n: 'nevoa', e: 'efeito', w: 'parede', escape: 'mover' }
    const aoTeclar = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      if (e.key === 'Escape') setColocando(null)
      const f = atalhos[e.key.toLowerCase()]
      if (!f) return
      setFerramenta(f)
      setSelecionadoId(null)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])

  // Gestor escolhe qual cena ver; jogador vê a ativa (o RLS só entrega ela).
  const cena = isGestor ? (mapas.find(m => m.id === vistaId) || ativo || mapas[0] || null) : ativo
  const cenaId = cena?.id
  const grade = cena && rascunho.cenaId === cena.id && rascunho.grade ? rascunho.grade : cena?.grade

  const { cards, sistema } = useCardsDaMesa(mesaId)
  const camposCombate = sistema?.config_layout?.campos_combate || [] // F31.3
  const { sessaoAtiva } = useSessoes(mesaId)
  const encontroApi = useEncontro(sessaoAtiva?.id, mesaId)
  const { encontro, combatentes } = encontroApi
  // F32.3 — avançar turno pelo mapa aplica os mesmos efeitos da sessão
  const aplicarHp = useAplicarHp({ cards, encontroApi, mesaId, sessaoId: sessaoAtiva?.id })
  const turno = useAvancarTurno({ encontroApi, cards, mesaId, sessaoId: sessaoAtiva?.id, aplicarHp })
  const tokensApi = useTokensMapa(cena?.id, mesaId, cena?.ativo)
  const desenhosApi = useDesenhosMapa(cena?.id, mesaId, cena?.ativo)
  const cardsPorFicha = useMemo(() => Object.fromEntries(cards.map(c => [c.id, c])), [cards])
  const campoCa = camposCombate.find(cc => ehCampoDefesa(cc.nome)) || null

  // "Ver como jogador" (26.5): o mestre enxerga exatamente o que a mesa enxerga.
  const verTudo = isGestor && !camadas.comoJogador
  // Mesmas regras do RLS (26.4): gestor sempre; jogador se liberado e não espectador.
  const podeDesenhar = isGestor || (!!cena?.jogadores_desenham && papel !== 'espectador')
  const ferramentaAtiva = (ferramenta === 'desenho' && !podeDesenhar) || ((ferramenta === 'nevoa' || ferramenta === 'efeito' || ferramenta === 'parede') && !isGestor) ? 'mover' : ferramenta
  // Painéis de gestor não abrem para jogador
  const painelVisivel = !isGestor && (painel === 'cenas' || painel === 'tokens' || painel === 'atmosfera') ? null : painel

  function setCamadas(c) {
    setCamadasEstado(c)
    try {
      const { comoJogador: _ignorado, ...lembrar } = c
      localStorage.setItem('mapa-camadas', JSON.stringify(lembrar))
    } catch { /* navegador sem storage: vale só nesta visita */ }
  }

  function escolherFerramenta(f) {
    setFerramenta(f)
    setSelecionadoId(null)
  }

  const alternarPainel = nome => setPainel(p => (p === nome ? null : nome))

  async function tentar(fn) {
    try { await fn() } catch (err) { setAviso(err.message || t('Algo deu errado.')) }
  }

  const combatentesAtivos = encontro ? combatentes : []
  const daVez = encontro ? ordenarPorIniciativa(combatentes)[encontro.turno_atual ?? 0] : null
  const nomeDaVez = String(daVez?.nome ?? '')
  const minhasFichas = cards.filter(c => podeEditarFicha(c.ficha, meuId))
  const fichasDaGaveta = isGestor ? cards : minhasFichas

  function abrirFicha(fichaId) {
    setFichaAberta(fichaId || fichasDaGaveta[0]?.id || null)
    setPainel('ficha')
  }

  const tokensVisuais = tokensApi.tokens.map(tk => {
    const card = tk.ficha_id ? cards.find(c => c.id === tk.ficha_id) : null
    const comb = tk.combatente_id ? combatentesAtivos.find(c => c.id === tk.combatente_id) : null
    const remoto = tokensApi.remotos[tk.id]
    return {
      ...tk,
      x: remoto?.x ?? tk.x,
      y: remoto?.y ?? tk.y,
      nome: card?.nome || tk.nome,
      imagem: card?.imagem || tk.imagem_url,
      vida: vidaDoToken(card, comb, verTudo),
      daVez: !!daVez && ((!!tk.ficha_id && tk.ficha_id === daVez.ficha_id) || tk.combatente_id === daVez.id),
      podeMover: isGestor || podeEditarFicha(card?.ficha, meuId),
      meu: podeEditarFicha(card?.ficha, meuId),
    }
  })
  // Memo: mantém a identidade entre quadros do pan/zoom (CamadaNevoa é memo).
  const nevoaSalva = cena && nevoaLocal?.cenaId === cena.id ? nevoaLocal.nevoa : cena?.nevoa
  const nevoa = useMemo(() => normalizarNevoa(nevoaSalva), [nevoaSalva])
  // Jogador não recebe tokens sob a névoa nem ocultos (a máscara só pinta; nome e
  // barra vazariam). O próprio token segue visível para o dono.
  // F63 — paredes da cena aberta (cópia local enquanto a gravação não sai)
  const parSalvas = cena && parLocal?.cenaId === cena.id ? parLocal.paredes : cena?.paredes
  const paredes = useMemo(() => normalizarParedes(parSalvas), [parSalvas])
  const blocos = useMemo(() => bloqueios(paredes), [paredes])
  // Origens da visão: tokens do jogador; o gestor "como jogador" usa as fichas que não são criatura.
  const chaveOrigens = verTudo ? '' : chaveDasOrigens(tokensVisuais, isGestor, cardsPorFicha)
  const origens = origensDaChave(chaveOrigens)
  const visaoLigada = paredes.ativa && blocos.length > 0 && origens.length > 0 && !verTudo
  const larguraCena = cena?.largura
  const alturaCena = cena?.altura
  // ponytail: cada posição nova de uma origem custa O(pontas × segmentos); o resto vem do cache (caminhoVisivel)
  const tokensNaTela = (verTudo ? tokensVisuais : tokensVisuais.filter(tt => tokenVisivelParaJogador(tt, nevoa)))
    .filter(tt => !visaoLigada || tt.meu || origens.some(o => enxerga(o, tt, blocos)))
  const selecionado = tokensNaTela.find(tt => tt.id === selecionadoId) || null
  const tamanhoGrade = Number(normalizarGrade(grade).tamanho) > 0 ? Number(normalizarGrade(grade).tamanho) : 70

  // F57 — atmosfera da cena aberta (cópia local enquanto a gravação não sai)
  const atmSalva = cena && atmLocal?.cenaId === cena.id ? atmLocal.atmosfera : cena?.atmosfera
  const atmosfera = useMemo(() => normalizarAtmosfera(atmSalva), [atmSalva])
  const fontes = useMemo(() => fontesDeLuz({ atmosfera, tokens: tokensNaTela, grade }), [atmosfera, tokensNaTela, grade])
  // Luz nunca atravessa parede (independe de a linha de visão estar ligada)
  const chaveFontes = fontes.map(f => `${f.id},${f.x},${f.y},${f.raioPx}`).join('|')
  const escura = atmosfera.luz.escuridao > 0.02 // sem escuridão a CamadaLuz não desenha nada
  const recortes = useMemo(
    () => (escura && blocos.length && larguraCena ? recortesDasFontes(chaveFontes, blocos, { largura: larguraCena, altura: alturaCena }) : undefined),
    [escura, chaveFontes, blocos, larguraCena, alturaCena],
  )
  const densidade = camadas.efeitos === false ? 0
    : particulasLigadas(nivelEfeitos, reduzido) ? 1
      : nivelEfeitos === 'sutis' && !reduzido ? 0.5 : 0
  const somVolume = preferencias.som_acao_ativo && camadas.som !== false ? preferencias.som_acao_volume : 0
  const efeitoAtual = efeitos.find(e => e.id === efeitoEscolhido) || efeitos[0] || null
  // Efeitos de ação já resolvidos para px do mapa (jogador não vê o que cai só sob a névoa)
  const ativosVfx = useMemo(() => {
    const tokens = tokensApi.tokens.map(tt => ({ ...tt, x: tokensApi.remotos[tt.id]?.x ?? tt.x, y: tokensApi.remotos[tt.id]?.y ?? tt.y }))
    return vfx.eventos.flatMap(e => {
      if (e.evento.mapa && e.evento.mapa !== cenaId) return [] // ponto de outra cena
      const r = resolverVfx(e.evento, { tokens, efeitos, grade })
      if (!r || (!verTudo && !r.para.some(p => pontoRevelado(nevoa, p)))) return []
      // F63: efeito cujo destino nenhuma origem enxerga não aparece para o jogador
      if (visaoLigada && !r.para.some(p => origensDaChave(chaveOrigens).some(o => enxerga(o, p, blocos)))) return []
      return [{ ...r, id: e.id, inicio: e.em }]
    })
  }, [vfx.eventos, cenaId, tokensApi.tokens, tokensApi.remotos, efeitos, grade, verTudo, nevoa, visaoLigada, chaveOrigens, blocos])

  async function gravarAtmosfera() {
    const g = gravandoAtm.current
    if (!g) return
    clearTimeout(g.timer)
    gravandoAtm.current = null
    try {
      await atualizar(g.cenaId, { atmosfera: g.nova })
    } catch (err) {
      setAviso(t('A atmosfera não foi salva: {erro}', { erro: err.message || t('erro') }))
    } finally {
      if (!gravandoAtm.current) setAtmLocal(null)
    }
  }
  function mudarAtmosfera(nova) {
    if (!isGestor || !cena) return
    const norm = normalizarAtmosfera(nova)
    setAtmLocal({ cenaId: cena.id, atmosfera: norm })
    if (gravandoAtm.current) clearTimeout(gravandoAtm.current.timer)
    gravandoAtm.current = { cenaId: cena.id, nova: norm, timer: setTimeout(gravarAtmosfera, 400) }
  }
  // Descarrega a gravação pendente ao trocar de cena e ao sair da página
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { gravarAtmosfera() }, [cena?.id])

  async function gravarParedes() {
    const g = gravandoPar.current
    if (!g) return
    clearTimeout(g.timer)
    gravandoPar.current = null
    try {
      await atualizar(g.cenaId, { paredes: g.nova })
    } catch (err) {
      setAviso(t('As paredes não foram salvas: {erro}', { erro: err.message || t('erro') }))
    } finally {
      if (!gravandoPar.current) setParLocal(null)
    }
  }
  function mudarParedes(nova) {
    if (!isGestor || !cena) return
    const norm = normalizarParedes(nova)
    setParLocal({ cenaId: cena.id, paredes: norm })
    if (gravandoPar.current) clearTimeout(gravandoPar.current.timer)
    gravandoPar.current = { cenaId: cena.id, nova: norm, timer: setTimeout(gravarParedes, 400) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => { gravarParedes() }, [cena?.id])

  // F53 — quem está dentro do círculo (só tokens que esta pessoa enxerga)
  const gradeNorm = normalizarGrade(grade)
  const raioPxArea = area ? (area.raio / (Number(gradeNorm.unidade) || 1)) * tamanhoGrade : 0
  const idsNaArea = area?.centro
    ? alvosNaArea({ centro: area.centro, raio: area.raio, tokens: tokensNaTela, combatentes: combatentesAtivos, grade: gradeNorm })
    : []
  const tokensDentroArea = tokensNaTela.filter(tt =>
    idsNaArea.some(id => { const c = combatentesAtivos.find(x => x.id === id); return tt.combatente_id === id || (!tt.combatente_id && c?.ficha_id && tt.ficha_id === c.ficha_id) }))

  function marcarCentroArea(p) {
    setArea(a => (a ? { ...a, centro: p } : a))
    // a régua (broadcast que já existe) mostra o raio para a mesa toda
    desenhosApi.medir(p, { x: p.x + raioPxArea, y: p.y })
  }
  function fecharArea(confirmar) {
    if (confirmar) setAlvosArea(idsNaArea)
    desenhosApi.encerrarRegua()
    setArea(null)
  }

  async function salvarNevoa(nova) {
    const seq = ++seqNevoa.current
    const cenaId = cena.id
    setNevoaLocal({ cenaId, nevoa: nova })
    try {
      await atualizar(cenaId, { nevoa: nova })
    } catch (err) {
      setAviso(t('A névoa não foi salva: {erro}', { erro: err.message || t('erro') }))
    } finally {
      if (seqNevoa.current === seq) setNevoaLocal(null)
    }
  }

  const aplicarOpNevoa = op => salvarNevoa(adicionarOpNevoa({ ...nevoa, ativa: true }, op))

  async function adicionarTokens(lista, tamanho = 1) {
    if (!cena) return
    const centro = visorApi.current?.centroVisivel() || { x: cena.largura / 2, y: cena.altura / 2 }
    const posicoes = espalhar(centro, lista.length, normalizarGrade(grade), cena.largura, cena.altura, tamanho, tokensApi.tokens)
    await tokensApi.adicionar(lista.map((tt, i) => ({ ...tt, ...posicoes[i] })))
  }

  // F31.3 — invocar do bestiário no mapa: combatentes (se há combate) + tokens com a arte
  async function invocarNoMapa(linhas, { criatura, noMapa }) {
    const combs = encontro ? await encontroApi.adicionarCombatentes(linhas) : []
    if (!noMapa || !cena) return
    await adicionarTokens(linhas.map((l, i) => ({
      nome: l.nome,
      imagem_url: criatura.imagem_url || null,
      // só a cópia do boss carrega ficha; mook fica ligado ao combatente
      ficha_id: l.ficha_id && l.ficha_id !== criatura.id ? l.ficha_id : null,
      combatente_id: combs[i]?.id || null,
      cor: '#B91C1C',
    })))
  }

  function focarCombatente(c) {
    const tk = tokensNaTela.find(tt => (c.ficha_id && tt.ficha_id === c.ficha_id) || tt.combatente_id === c.id)
    if (!tk) { setAviso(t('{nome} não tem token nesta cena.', { nome: c.nome })); return }
    visorApi.current?.centralizar(tk)
    setSelecionadoId(tk.id)
  }

  function alternarTelaCheia() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen()
  }

  let conteudo
  if (loading || !papelCarregado) {
    conteudo = <Aviso>{t('Carregando mapa…')}</Aviso>
  } else if (indisponivel) {
    conteudo = (
      <Aviso>
        {t('O mapa ainda não está ativado neste banco.')}
        {isGestor && <span className="block mt-2 text-ink-dim text-sm">{t('Rode o arquivo')} <code>sql/fase26_mesa_virtual.sql</code> {t('no SQL Editor do Supabase.')}</span>}
      </Aviso>
    )
  } else if (!cena) {
    conteudo = (
      <Aviso>
        {isGestor ? t('Envie a imagem do primeiro mapa no painel de cenas.') : t('O mestre ainda não mostrou nenhum mapa.')}
      </Aviso>
    )
  } else {
    const propsTokens = {
      largura: cena.largura,
      altura: cena.altura,
      selecionadoId,
      onSelecionar: setSelecionadoId,
      onArrastar: tokensApi.arrastar,
      onSoltar: tokensApi.mover,
    }
    conteudo = (
      <MapaVisor
        mapa={cena}
        grade={grade}
        mostrarGrade={camadas.grade}
        chaveEnquadrar={chaveEnquadrar}
        apiRef={visorApi}
        onToqueVazio={() => { setSelecionadoId(null); setMenuCamadas(false) }}
        onToqueLongo={p => desenhosApi.pingar(p.x, p.y)}
        camadas={ctx => (
          <>
            {camadas.desenhos && (
              <CamadaDesenhos
                zoom={ctx.vista.zoom}
                desenhos={desenhosApi.desenhos}
                rascunho={rascunhoDesenho}
                borracha={ferramentaAtiva === 'desenho' && configDesenho.forma === 'borracha'}
                meuId={meuId}
                apagaTodos={isGestor}
                onApagar={id => tentar(() => desenhosApi.apagar(id))}
              />
            )}
            {camadas.tokens && (
              <CamadaTokens ctx={ctx} tokens={verTudo ? tokensNaTela : tokensNaTela.filter(tt => !tt.meu)} {...propsTokens} />
            )}
            <CamadaLuz atmosfera={atmosfera} fontes={fontes} largura={cena.largura} altura={cena.altura} translucida={verTudo} reduzido={reduzido} recortes={recortes} />
            <CamadaNevoa nevoa={nevoa} rascunho={rascunhoNevoa} largura={cena.largura} altura={cena.altura} translucida={verTudo} />
            {visaoLigada && <CamadaVisao chave={chaveOrigens} blocos={blocos} largura={cena.largura} altura={cena.altura} translucida={camadas.comoJogador} />}
            {isGestor && (ferramentaAtiva === 'parede' || verTudo) && <ParedesGestor paredes={paredes} selecionada={selParede} />}
            {/* Jogador: o próprio token fica ACIMA da névoa (nunca some para o dono) */}
            {camadas.tokens && !verTudo && (
              <CamadaTokens ctx={ctx} tokens={tokensNaTela.filter(tt => tt.meu)} comDefs={false} {...propsTokens} />
            )}
            <CamadaReguas ctx={ctx} reguas={desenhosApi.reguas} />
            <CamadaPings ctx={ctx} pings={desenhosApi.pings} />
            {ferramentaAtiva === 'nevoa' && (
              <EditorNevoa
                ctx={ctx}
                largura={cena.largura}
                altura={cena.altura}
                config={{ ...configNevoa, raio: configNevoa.raio ?? tamanhoGrade }}
                onRascunho={setRascunhoNevoa}
                onConcluir={aplicarOpNevoa}
              />
            )}
            {ferramentaAtiva === 'parede' && (
              <EditorParedes
                ctx={ctx}
                largura={cena.largura}
                altura={cena.altura}
                paredes={paredes}
                grade={grade}
                modo={modoParede}
                onAdicionar={seg => mudarParedes(adicionarSegmento(paredes, seg))}
                onAlternarPorta={id => mudarParedes(alternarPorta(paredes, id))}
                onSelecionar={setSelParede}
              />
            )}
            {ferramentaAtiva === 'desenho' && configDesenho.forma !== 'borracha' && (
              <EditorDesenho
                ctx={ctx}
                largura={cena.largura}
                altura={cena.altura}
                config={configDesenho}
                onRascunho={setRascunhoDesenho}
                onConcluir={d => tentar(() => desenhosApi.desenhar(d))}
              />
            )}
            {ferramentaAtiva === 'regua' && (
              <EditorRegua ctx={ctx} largura={cena.largura} altura={cena.altura} onMedir={desenhosApi.medir} onFim={desenhosApi.encerrarRegua} />
            )}
            {ferramentaAtiva === 'ping' && (
              <EditorPing ctx={ctx} largura={cena.largura} altura={cena.altura} onPing={desenhosApi.pingar} />
            )}
            {isGestor && colocando && (
              <CapturaMapa
                ctx={ctx} largura={cena.largura} altura={cena.altura}
                onInicio={p => { mudarAtmosfera(colocarNoMapa(atmosfera, colocando, p, Number(gradeNorm.unidade) || 1)); setColocando(null) }}
              />
            )}
            {ferramentaAtiva === 'efeito' && !colocando && efeitoAtual && (
              <EditorEfeito
                ctx={ctx} largura={cena.largura} altura={cena.altura}
                onSoltar={({ de, para }) => vfx.disparar({ mapa: cena.id, efeito: efeitoAtual, de, para: [para] })}
              />
            )}
            {area && (
              <CamadaArea
                ctx={ctx} largura={cena.largura} altura={cena.altura}
                centro={area.centro} raioPx={raioPxArea} tokensDentro={tokensDentroArea}
                onCentro={marcarCentroArea}
              />
            )}
            {isGestor && painelVisivel === 'atmosfera' && !colocando && (
              <AlcasAtmosfera
                alcas={alcasDaAtmosfera(atmosfera, grade)}
                ctx={ctx} largura={cena.largura} altura={cena.altura}
                onMover={(tipo, id, x, y) => mudarAtmosfera(
                  tipo === 'efeito' ? atualizarEfeito(atmosfera, id, { x, y }) : atualizarFonte(atmosfera, id, { x, y }),
                )}
              />
            )}
          </>
        )}
        sobreposicao={ctx => (
          <>
            <CamadaAtmosfera atmosfera={atmosfera} vista={ctx.vista} nevoa={nevoa} verTudo={verTudo} densidade={densidade} somVolume={somVolume} grade={grade} />
            <CamadaVfx ativos={ativosVfx} vista={ctx.vista} densidade={densidade} somAtivo={somVolume > 0} somVolume={somVolume} />
            {selecionado && (
              <MenuToken
                ctx={ctx}
                token={selecionado}
                isGestor={isGestor}
                onAtualizar={tokensApi.atualizar}
                onRemover={async id => { await tokensApi.remover(id); setSelecionadoId(null) }}
                onAbrirFicha={abrirFicha}
              />
            )}
          </>
        )}
      />
    )
  }

  const botaoPainel = (nome, icone, rotulo, extra = {}) => (
    <button
      onClick={() => (nome === 'ficha' && painelVisivel !== 'ficha' ? abrirFicha(fichaAberta) : alternarPainel(nome))}
      className={`${BTN_ICONE} hover:bg-hover ${painelVisivel === nome ? 'text-accent-300 bg-hover' : 'text-ink'}`}
      title={rotulo}
      aria-label={rotulo}
      {...extra}
    >
      {icone} <span className="hidden lg:inline">{rotulo}</span>
      {nome === 'chat' && chat.naoLidas > 0 && painelVisivel !== 'chat' && (
        <span className="ml-1 inline-flex items-center justify-center text-xs font-bold bg-accent-500 text-ink rounded-full w-5 h-5">
          {chat.naoLidas > 9 ? '9+' : chat.naoLidas}
        </span>
      )}
    </button>
  )
  const avisoAtual = aviso || turno.avisoTurno

  return (
    <div className="h-[100dvh] flex flex-col bg-void overflow-hidden">
      <header className="relative h-12 shrink-0 flex items-center gap-1 sm:gap-2 px-2 sm:px-3 border-b border-border bg-bg/95 z-20">
        <button onClick={() => navigate(voltarPara)} className="text-accent-400 hover:text-ink text-sm px-1 sm:px-2 shrink-0">
          ← <span className="hidden sm:inline">{t('Voltar')}</span>
        </button>
        <h1 className="text-ink font-semibold truncate min-w-0">{cena?.nome || t('Mapa')}</h1>
        {isGestor && cena && (
          <span className={`hidden md:inline text-xs shrink-0 ${cena.ativo ? 'text-ok' : 'text-ink-dim'}`}>
            {cena.ativo ? t('● jogadores veem') : t('só gestores veem')}
          </span>
        )}
        {camadas.comoJogador && <span className="hidden sm:inline text-xs text-warn shrink-0">{t('vendo como jogador')}</span>}
        {daVez && <span className="hidden xl:inline text-xs text-dice-400 shrink-0 truncate">{t('Vez de {nome}', { nome: nomeDaVez })}</span>}
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1 shrink-0">
          {!indisponivel && (
            <>
              {botaoPainel('rolagens', '🎲', t('Rolagens'))}
              {botaoPainel('chat', '💬', t('Chat'))}
              {botaoPainel('notas', '📝', t('Notas'))}
              {(encontro || (isGestor && sessaoAtiva)) && botaoPainel('combate', '⚔', t('Combate'))}
              {fichasDaGaveta.length > 0 && botaoPainel('ficha', '📜', t('Ficha'))}
              <button
                onClick={() => setMenuCamadas(v => !v)}
                className={`${BTN_ICONE} hover:bg-hover ${menuCamadas ? 'text-accent-300 bg-hover' : 'text-ink'}`}
                title={t('Camadas visíveis')}
                aria-label={t('Camadas visíveis')}
              >
                👁
              </button>
            </>
          )}
          {isGestor && !indisponivel && (
            <>
              {botaoPainel('tokens', '●', t('Tokens'), { disabled: !cena })}
              {botaoPainel('atmosfera', '✨', t('Atmosfera'), { disabled: !cena })}
              {botaoPainel('cenas', <Ilustra nome="mapa" tamanho={18} />, t('Cenas'))}
            </>
          )}
        </div>
        {menuCamadas && <MenuCamadas camadas={camadas} onCamadas={setCamadas} isGestor={isGestor} />}
      </header>
      <TrilhaMesa mesaId={mesaId} isGestor={isGestor} reservarEspaco={false} />
      {/* F44 — flutuante: o cabeçalho do mapa já não tem espaço no celular */}
      <XCard mesaId={mesaId} isGestor={isGestor} className="fixed bottom-3 right-3 z-40" />

      <div className="relative flex-1 flex min-h-0">
        <main className="relative flex-1 min-w-0">
          {conteudo}
          {avisoAtual && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 w-[min(28rem,calc(100%-1.5rem))] rounded-xl border border-amber-700/70 bg-amber-950/90 px-4 py-2 flex items-start gap-3">
              <p className="text-amber-100 text-sm flex-1">{avisoAtual}</p>
              <button onClick={() => { setAviso(''); turno.setAvisoTurno('') }} className="text-amber-400 hover:text-amber-100 text-sm" title={t('Dispensar')}>✕</button>
            </div>
          )}
          {cena && !indisponivel && (
            <BarraFerramentas
              ferramenta={ferramentaAtiva}
              onFerramenta={escolherFerramenta}
              podeDesenhar={podeDesenhar}
              isGestor={isGestor}
              onEnquadrar={() => setChaveEnquadrar(k => k + 1)}
              onTelaCheia={telaCheiaDisponivel ? alternarTelaCheia : null}
            />
          )}
          {cena && area && (
            <BarraArea n={idsNaArea.length} temCentro={!!area.centro} onConfirmar={() => fecharArea(true)} onCancelar={() => fecharArea(false)} />
          )}
          {cena && isGestor && colocando && (
            // No celular o painel sai da frente enquanto se escolhe o ponto: o aviso e o cancelar ficam no mapa
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 rounded-xl border border-border bg-bg/95 px-3 py-2 shadow-xl text-sm text-ink">
              <span>{colocando.oQue === 'mover' ? t('Toque no mapa para mover') : t('Toque no mapa para colocar')}</span>
              <button type="button" onClick={() => setColocando(null)} className="min-h-[24px] px-2 rounded-lg bg-hover text-ink hover:bg-border">{t('Cancelar')}</button>
            </div>
          )}
          {cena && ferramentaAtiva === 'nevoa' && (
            <BarraNevoa
              nevoa={nevoa}
              config={{ ...configNevoa, raio: configNevoa.raio ?? tamanhoGrade }}
              tamanhoGrade={tamanhoGrade}
              onConfig={setConfigNevoa}
              onAlternar={() => salvarNevoa({ ...nevoa, ativa: !nevoa.ativa })}
              onTudo={modo => aplicarOpNevoa({ modo, forma: 'tudo' })}
              onFechar={() => escolherFerramenta('mover')}
            />
          )}
          {cena && ferramentaAtiva === 'parede' && (
            <BarraParedes
              paredes={paredes}
              modo={modoParede}
              onModo={setModoParede}
              selecionada={paredes.segmentos.some(s => s.id === selParede) ? selParede : null}
              onAlternarVisao={() => mudarParedes(definirVisaoAtiva(paredes, !paredes.ativa))}
              onApagar={() => { mudarParedes(removerSegmento(paredes, selParede)); setSelParede(null) }}
              onLimpar={() => { mudarParedes(limparParedes(paredes)); setSelParede(null) }}
              onFechar={() => escolherFerramenta('mover')}
            />
          )}
          {cena && ferramentaAtiva === 'efeito' && (
            <BarraVfx efeitos={efeitos} escolhido={efeitoAtual?.id} onEscolher={setEfeitoEscolhido} />
          )}
          {cena && ferramentaAtiva === 'desenho' && (
            <BarraDesenho
              config={configDesenho}
              onConfig={setConfigDesenho}
              isGestor={isGestor}
              jogadoresDesenham={!!cena.jogadores_desenham}
              onAlternarJogadores={() => tentar(() => atualizar(cena.id, { jogadores_desenham: !cena.jogadores_desenham }))}
              onLimpar={todos => tentar(() => desenhosApi.limpar(todos))}
              onFechar={() => escolherFerramenta('mover')}
            />
          )}
        </main>

        {!indisponivel && painelVisivel && (
          <aside
            className={`absolute sm:static right-0 inset-y-0 z-10 max-w-[92vw] shrink-0 border-l border-border bg-bg ${area || colocando ? 'max-sm:hidden ' : ''}${
              painelVisivel === 'ficha' ? 'w-[28rem] flex flex-col overflow-hidden'
                : painelVisivel === 'chat' ? 'w-80 flex flex-col overflow-hidden p-3' : 'w-80 overflow-y-auto'
            }`}
          >
            {painelVisivel === 'cenas' || ((painelVisivel === 'tokens' || painelVisivel === 'atmosfera') && !cena) ? (
              <PainelCenas
                mapas={mapas}
                cena={cena}
                onVer={id => { setVistaId(id); setSelecionadoId(null) }}
                onCriar={async dados => {
                  const nova = await criar(dados)
                  setVistaId(nova.id)
                }}
                onAtivar={ativar}
                onRemover={remover}
                onAtualizar={atualizar}
                onRascunhoGrade={(cenaId, g) => setRascunho({ cenaId, grade: g })}
              />
            ) : painelVisivel === 'tokens' ? (
              <PainelTokens
                cards={cards}
                combatentes={combatentesAtivos}
                tokens={tokensApi.tokens}
                onAdicionar={adicionarTokens}
                onEnviarImagem={tokensApi.enviarImagem}
                acoesBestiario={isGestor && (
                  <InvocarBestiario
                    mesaId={mesaId} meuId={meuId} isGestor={isGestor}
                    camposCombate={camposCombate}
                    nomesExistentes={combatentes.map(c => c.nome)}
                    comMapa={!!cena}
                    onInvocar={invocarNoMapa}
                    className="w-full py-2 rounded-lg bg-hover text-ink text-sm hover:bg-border transition-colors"
                    rotulo={<span className="inline-flex items-center justify-center gap-2 w-full"><Ilustra nome="garra" tamanho={18} /> {t('Invocar do bestiário')}</span>}
                  />
                )}
              />
            ) : painelVisivel === 'atmosfera' ? (
              <PainelAtmosfera
                atmosfera={atmosfera}
                onMudar={mudarAtmosfera}
                cenas={ext.conteudo.cenas}
                grade={grade}
                colocando={colocando}
                onColocar={setColocando}
                onAbrirExtensoes={() => setExtAberto(true)}
              />
            ) : painelVisivel === 'rolagens' ? (
              <PainelRolagens mesaId={mesaId} podeRolar={papel !== 'espectador'} meuId={meuId} sessaoId={sessaoAtiva?.id} />
            ) : painelVisivel === 'chat' ? (
              <PainelChat chat={chat} mesaId={mesaId} meuId={meuId} isGestor={isGestor} podeRolar={papel !== 'espectador'} sessaoId={sessaoAtiva?.id} className="flex-1" />
            ) : painelVisivel === 'notas' ? (
              <div className="p-4"><PainelNotas mesaId={mesaId} meuId={meuId} estreito /></div>
            ) : painelVisivel === 'combate' ? (
              <PainelCombateMapa
                encontro={encontro}
                combatentes={combatentes}
                isGestor={isGestor}
                onProximo={turno.proximoTurno}
                onAnterior={encontroApi.turnoAnterior}
                onFocar={focarCombatente}
                onAbrirSessao={sessaoAtiva ? () => navigate(`/mesa/${mesaId}/sessao/${sessaoAtiva.id}`) : null}
                condicoes={encontroApi.condicoes}
                cardsPorFicha={cardsPorFicha}
                campoCaId={campoCa?.id || null}
                meuUserId={meuId}
                mesaId={mesaId}
                sessaoId={sessaoAtiva?.id}
                onAplicarEmAlvos={aplicarHp.aplicarEmAlvos}
                onEscolherArea={raio => { setArea({ raio, centro: null }); setSelecionadoId(null) }}
                alvosArea={alvosArea}
                unidadeArea={gradeNorm.unidade_nome || 'm'}
                efeitosVfx={efeitos}
                onEfeito={vfx.disparar}
              />
            ) : (
              <GavetaFicha
                mesaId={mesaId}
                fichaId={fichaAberta}
                // Ficha de outra pessoa aberta pelo token também entra na lista
                fichas={fichasDaGaveta.some(f => f.id === fichaAberta) ? fichasDaGaveta : [...fichasDaGaveta, ...cards.filter(c => c.id === fichaAberta)]}
                onEscolher={setFichaAberta}
              />
            )}
          </aside>
        )}
      </div>
      <ModalExtensoes aberto={extAberto} onFechar={() => setExtAberto(false)} extensoes={ext.extensoes} onInstalar={ext.instalar} onRemover={ext.remover} />
    </div>
  )
}

/** Ferramenta "Efeito": clique solta no ponto; arrastar mais de 8 px (de tela) lança de um ponto a outro. */
function EditorEfeito({ ctx, largura, altura, onSoltar }) {
  const inicio = useRef(null)
  return (
    <CapturaMapa
      ctx={ctx} largura={largura} altura={altura}
      onInicio={p => { inicio.current = p }}
      onFim={(p, concluiu) => {
        const i = inicio.current
        inicio.current = null
        if (!concluiu || !i) return
        onSoltar(Math.hypot(p.x - i.x, p.y - i.y) * ctx.vista.zoom > 8 ? { de: i, para: p } : { de: null, para: p })
      }}
    />
  )
}

function Aviso({ children }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <p className="text-ink text-center max-w-sm">{children}</p>
    </div>
  )
}
