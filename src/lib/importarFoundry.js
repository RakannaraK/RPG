import { t } from '../i18n'
import { FORMATO_FICHA } from './fichaPortatil'
// Importar personagem 5e do Foundry VTT → formato portátil (puro). Dado não confiável:
// tudo é clampado; o que não casa com o sistema da mesa é ignorado.

const sem = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n)
const num = (v, min, max) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null }

const ATRIBUTOS = { str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma' }
const PERICIAS = {
  acr: 'Acrobacia', ani: 'Adestrar Animais', arc: 'Arcanismo', ath: 'Atletismo', dec: 'Enganação', his: 'História',
  ins: 'Intuição', itm: 'Intimidação', inv: 'Investigação', med: 'Medicina', nat: 'Natureza', prc: 'Percepção',
  prf: 'Atuação', per: 'Persuasão', rel: 'Religião', slt: 'Prestidigitação', ste: 'Furtividade', sur: 'Sobrevivência',
}
// Foundry costuma vir em inglês; nomes do SRD em português
const EN = {
  barbarian: 'Bárbaro', bard: 'Bardo', cleric: 'Clérigo', druid: 'Druida', fighter: 'Guerreiro', monk: 'Monge',
  paladin: 'Paladino', ranger: 'Patrulheiro', rogue: 'Ladino', sorcerer: 'Feiticeiro', warlock: 'Bruxo', wizard: 'Mago',
  dwarf: 'Anão', elf: 'Elfo', human: 'Humano', dragonborn: 'Draconato', gnome: 'Gnomo', 'half-elf': 'Meio-Elfo', 'half-orc': 'Meio-Orc',
}
const TIPOS_ITEM = ['weapon', 'equipment', 'consumable', 'tool', 'loot', 'backpack']
const MAX_ITENS = 200

const dadosDe = ator => ator?.system || ator?.data?.data || ator?.data

export function ehAtorFoundry(json) {
  return ['character', 'npc'].includes(json?.type) && !!dadosDe(json)?.abilities
}

/** Devolve o nome do sistema que casa com `nome` (ou o inglês traduzido), senão null. */
const casar = (lista, nome) => {
  const alvo = sem(EN[sem(nome)] || nome)
  return alvo ? (lista || []).find(x => sem(x.nome) === alvo)?.nome ?? null : null
}

export function foundryParaPortatil(ator, sistema) {
  const sys = dadosDe(ator) || {}
  const itens = Array.isArray(ator.items) ? ator.items : []
  const dados = i => i?.system || i?.data || {}

  const valores_atributos = []
  for (const [k, nome] of Object.entries(ATRIBUTOS)) {
    const valor = num(sys.abilities?.[k]?.value, 1, 99)
    const atributo = casar(sistema?.atributos, nome)
    if (valor != null && atributo) valores_atributos.push({ atributo, valor })
  }
  if (!valores_atributos.length) throw new Error(t('Este personagem é de 5e. Use uma mesa com o modelo Fantasia 5e para importar.'))

  const pericias_ficha = []
  for (const [k, nome] of Object.entries(PERICIAS)) {
    const pericia = casar(sistema?.pericias, nome)
    // value 1 = proficiente, 2 = especialista (o formato só guarda proficiente)
    if (pericia && Number(sys.skills?.[k]?.value) >= 1) pericias_ficha.push({ pericia, proficiente: true })
  }

  const classes = itens.filter(i => i?.type === 'class')
  const nivel = classes.reduce((s, i) => s + (num(dados(i).levels, 0, 20) || 0), 0)
  const racaItem = itens.find(i => i?.type === 'race')?.name ?? sys.details?.race
  const racaRef = casar(sistema?.racas, racaItem)
  const classeRef = casar(sistema?.classes, classes[0]?.name)

  const hp = sys.attributes?.hp || {}
  const hp_maximo = num(hp.max, 0, 9999)
  const hp_atual = num(hp.value, 0, 9999)
  const ficha = {
    nome_personagem: txt(ator.name, 100) || t('Personagem importado'),
    ...(nivel ? { nivel: Math.min(nivel, 20) } : {}),
    ...(hp_maximo != null ? { hp_maximo } : {}),
    ...(hp_atual != null ? { hp_atual } : {}),
    raca_ref: racaRef, classe_ref: classeRef,
  }

  const itens_ficha = itens.filter(i => TIPOS_ITEM.includes(i?.type) && txt(i.name)).slice(0, MAX_ITENS).map((i, _idx) => {
    const q = num(dados(i).quantity, 1, 99999) || 1
    return {
      _idx, nome: txt(i.name), categoria: null,
      tipo: i.type === 'weapon' ? 'arma' : ['light', 'medium', 'heavy', 'shield'].includes(dados(i).type?.value ?? dados(i).armor?.type) ? 'armadura' : 'item',
      ...(q > 1 ? { descricao: t('Quantidade: {n}', { n: q }) } : {}),
    }
  })

  return {
    ...FORMATO_FICHA, sistema: { nome: 'Foundry VTT (5e)' }, ficha,
    filhos: { valores_atributos, pericias_ficha, itens_ficha },
  }
}
