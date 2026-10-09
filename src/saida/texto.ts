import { chaveDe } from '../decisoes'
import type { Achado, TipoDado } from '../tipos'

const ROTULO: Partial<Record<TipoDado, string>> = { MANUAL: 'DADO' }

/**
 * Troca cada trecho sensível por [TIPO_n]. O mesmo valor recebe sempre o mesmo
 * número, contado por tipo na ordem em que aparece.
 */
export function gerarTextoLimpo(texto: string, sensiveis: Achado[]): string {
  const ordenados = [...sensiveis].sort((a, b) => a.inicio - b.inicio)
  const numeros = new Map<string, number>()
  const contagem = new Map<string, number>()
  let saida = ''
  let cursor = 0
  for (const a of ordenados) {
    if (a.inicio < cursor) continue
    const rotulo = ROTULO[a.tipo] ?? a.tipo
    const chave = chaveDe(a)
    if (!numeros.has(chave)) {
      const n = (contagem.get(rotulo) ?? 0) + 1
      contagem.set(rotulo, n)
      numeros.set(chave, n)
    }
    saida += texto.slice(cursor, a.inicio) + `[${rotulo}_${numeros.get(chave)}]`
    cursor = a.fim
  }
  return (saida + texto.slice(cursor)).trimEnd() + '\n'
}
