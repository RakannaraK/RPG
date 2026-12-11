// Modelo "Fantasia 5e (SRD 5.1)": só nomes e números do SRD 5.1, sem texto descritivo.
// Mesmo formato do export de sistema (ver systemSerializer.js). Distâncias em metros.
export const ATRIBUICAO_SRD_5_1 = 'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.'

// ids fixos: d5e0GGGG-... (G = grupo, N = número)
const id = (g, n) => `d5e0${String(g).padStart(4, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = 1, P = 2, R = 3, C = 4, M = 5

const REGRA = { tipo: 'dados', quantidade: 4, lados: 6, descartar_menores: 1, descartar_maiores: 0, bonus_fixo: 0 }
const ATR = ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma']
const atributos = ATR.map((nome, i) => ({ id: id(A, i + 1), nome, ordem: i, regra_rolagem: { ...REGRA } }))
const a = nome => id(A, ATR.indexOf(nome) + 1)

const PERICIAS = [
  ['Acrobacia', 'Destreza'], ['Adestrar Animais', 'Sabedoria'], ['Arcanismo', 'Inteligência'],
  ['Atletismo', 'Força'], ['Atuação', 'Carisma'], ['Enganação', 'Carisma'],
  ['Furtividade', 'Destreza'], ['História', 'Inteligência'], ['Intimidação', 'Carisma'],
  ['Intuição', 'Sabedoria'], ['Investigação', 'Inteligência'], ['Medicina', 'Sabedoria'],
  ['Natureza', 'Inteligência'], ['Percepção', 'Sabedoria'], ['Persuasão', 'Carisma'],
  ['Prestidigitação', 'Destreza'], ['Religião', 'Inteligência'], ['Sobrevivência', 'Sabedoria'],
  ...ATR.map(n => [`Salvaguarda de ${n}`, n]),
]
const pericias = PERICIAS.map(([nome, attr], i) => ({ id: id(P, i + 1), nome, atributo_base_id: a(attr), ordem: i }))

// [nome, deslocamento em m, [[atributo, bônus]...]]
const RACAS = [
  ['Anão', 7.5, [['Constituição', 2]]],
  ['Draconato', 9, [['Força', 2], ['Carisma', 1]]],
  ['Elfo', 9, [['Destreza', 2]]],
  ['Gnomo', 7.5, [['Inteligência', 2]]],
  ['Halfling', 7.5, [['Destreza', 2]]],
  ['Humano', 9, ATR.map(n => [n, 1])],
  ['Meio-elfo', 9, [['Carisma', 2]]], // +1 em dois atributos à escolha: o mestre aplica na ficha
  ['Meio-orc', 9, [['Força', 2], ['Constituição', 1]]],
  ['Tiefling', 9, [['Carisma', 2], ['Inteligência', 1]]],
]
let m = 0
const racas = RACAS.map(([nome, desloc, bonus], i) => {
  const rid = id(R, i + 1)
  const mod = (alvo, operacao, valor, tipo) => ({ id: id(M, ++m), raca_id: rid, tipo, alvo, operacao, valor: String(valor) })
  return {
    id: rid,
    nome,
    descricao: `Deslocamento ${String(desloc).replace('.', ',')} m.`,
    linhas_nativas: [],
    modificadores: [
      ...bonus.map(([n, v]) => mod(a(n), 'somar', v, 'atributo')),
      mod('desloc', 'definir', desloc, 'combate'),
    ],
  }
})

// [nome, dado de vida, [salvaguardas]]
const CLASSES = [
  ['Bárbaro', 12, ['Força', 'Constituição']], ['Bardo', 8, ['Destreza', 'Carisma']],
  ['Bruxo', 8, ['Sabedoria', 'Carisma']], ['Clérigo', 8, ['Sabedoria', 'Carisma']],
  ['Druida', 8, ['Inteligência', 'Sabedoria']], ['Feiticeiro', 6, ['Constituição', 'Carisma']],
  ['Guerreiro', 10, ['Força', 'Constituição']], ['Ladino', 8, ['Destreza', 'Inteligência']],
  ['Mago', 6, ['Inteligência', 'Sabedoria']], ['Monge', 8, ['Força', 'Destreza']],
  ['Paladino', 10, ['Sabedoria', 'Carisma']], ['Patrulheiro', 10, ['Força', 'Destreza']],
]
const classes = CLASSES.map(([nome, dv, saves], i) => ({
  id: id(C, i + 1),
  nome,
  descricao: `Dado de vida d${dv}. Salvaguardas: ${saves.join(' e ')}.`,
  linhas_nativas: [],
  modificadores: [],
}))

const DESCRICAO = `Atributos, 18 perícias, salvaguardas, bônus de proficiência, 12 classes e 9 raças do SRD 5.1. Nomes e números apenas. ${ATRIBUICAO_SRD_5_1}`

export const FANTASIA_5E = {
  versao: 1,
  sistema: {
    nome: 'Fantasia 5e (SRD 5.1)',
    descricao: DESCRICAO,
    config_layout: {
      dado_padrao: 20,
      formula_modificador: 'piso((_x - 10) / 2)',
      formula_proficiencia: 'piso((nivel - 1) / 4) + 2',
      resolucao: { modo: 'soma' },
      secoes: { atributos: true, pericias: true, combate: true, acoes: true, inventario: true, tracos: true, notas: true },
      campos_combate: [
        { id: 'ca', nome: 'Classe de Armadura', tipo: 'calculado', formula: '10 + mod(destreza)', exibir_combate: true },
        { id: 'ini', nome: 'Iniciativa', tipo: 'calculado', formula: 'mod(destreza)' },
        { id: 'desloc', nome: 'Deslocamento', tipo: 'manual', formula: '' },
      ],
    },
  },
  atributos,
  pericias,
  racas,
  classes,
}
