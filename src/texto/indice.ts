import type { PosicaoOrigem } from '../tipos'

/**
 * Inverso do mapa da normalização: página -> caractere da página -> posição no
 * texto analisado. Caracteres descartados na normalização ficam de fora.
 */
export function indicesPorPagina(mapa: (PosicaoOrigem | null)[]): Map<number, Map<number, number>> {
  const r = new Map<number, Map<number, number>>()
  mapa.forEach((origem, i) => {
    if (!origem) return
    let pagina = r.get(origem.pagina)
    if (!pagina) r.set(origem.pagina, (pagina = new Map()))
    pagina.set(origem.caractere, i)
  })
  return r
}

/** Posições selecionadas (em qualquer ordem) -> [inicio, fim) no texto analisado. */
export function intervaloDaSelecao(indices: number[]): [number, number] | null {
  if (!indices.length) return null
  return [Math.min(...indices), Math.max(...indices) + 1]
}
