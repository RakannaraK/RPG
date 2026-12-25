import { useState } from 'react'

// Compara como texto, e como número se o valor for número: o campo guarda "12" ou
// "08" (digitado) e o banco devolve 12 ou 8
export function acompanhar(local, anterior, novo) {
  const igual = String(local) === String(anterior)
    || (typeof anterior === 'number' && local !== '' && Number(local) === anterior)
  return igual ? novo : local
}

/**
 * Campo editável que copia um valor da ficha. A ficha não remonta mais a cada
 * recarga (BD-06): o que muda por fora aparece aqui, sem apagar o que a pessoa
 * digitou e ainda não salvou.
 */
export function useCampoDaFicha(valor) {
  const [campo, setCampo] = useState(valor)
  const [visto, setVisto] = useState(valor)
  if (!Object.is(visto, valor)) {
    setVisto(valor)
    setCampo(c => acompanhar(c, visto, valor))
  }
  return [campo, setCampo]
}
