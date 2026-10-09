import type { Achado, PaginaExtraida, PosicaoOrigem, Quad, Retangulo } from '../tipos'

const caixaDoQuad = (q: Quad): Retangulo => [
  Math.min(q[0], q[2], q[4], q[6]),
  Math.min(q[1], q[3], q[5], q[7]),
  Math.max(q[0], q[2], q[4], q[6]),
  Math.max(q[1], q[3], q[5], q[7]),
]

/**
 * Converte achados (offsets no texto normalizado) em retângulos por página.
 * Caracteres vizinhos na mesma linha viram um retângulo só; um achado que
 * atravessa linhas ou páginas vira um retângulo por linha.
 */
export function retangulosDe(
  achados: Achado[],
  mapa: (PosicaoOrigem | null)[],
  paginas: PaginaExtraida[],
): Map<number, Retangulo[]> {
  const porIndice = new Map(paginas.map((p) => [p.indice, p]))
  const resultado = new Map<number, Retangulo[]>()

  for (const a of achados) {
    let atual: { pagina: number; r: Retangulo } | null = null
    const fechar = () => {
      if (!atual) return
      const lista = resultado.get(atual.pagina) ?? []
      lista.push(atual.r)
      resultado.set(atual.pagina, lista)
      atual = null
    }
    for (let i = a.inicio; i < a.fim; i++) {
      const origem = mapa[i]
      const quad = origem && porIndice.get(origem.pagina)?.caracteres[origem.caractere]?.quad
      if (!origem || !quad) continue
      const c = caixaDoQuad(quad)
      const altura = c[3] - c[1]
      const mesmaLinha =
        atual !== null &&
        atual.pagina === origem.pagina &&
        Math.abs(atual.r[1] - c[1]) < altura / 2 &&
        c[0] >= atual.r[0] - altura
      if (atual && mesmaLinha) {
        atual.r = [Math.min(atual.r[0], c[0]), Math.min(atual.r[1], c[1]), Math.max(atual.r[2], c[2]), Math.max(atual.r[3], c[3])]
      } else {
        fechar()
        atual = { pagina: origem.pagina, r: c }
      }
    }
    fechar()
  }
  return resultado
}

/**
 * Quads de cada caractere visível dos achados, por página — é o que vai para a
 * redação. Ao contrário dos retângulos (só para destacar na tela), quads
 * acompanham texto girado, inclinado ou vertical.
 */
export function quadsDe(
  achados: Achado[],
  mapa: (PosicaoOrigem | null)[],
  paginas: PaginaExtraida[],
): Map<number, Quad[]> {
  const porIndice = new Map(paginas.map((p) => [p.indice, p]))
  const resultado = new Map<number, Quad[]>()
  for (const a of achados) {
    for (let i = a.inicio; i < a.fim; i++) {
      const origem = mapa[i]
      const ch = origem && porIndice.get(origem.pagina)?.caracteres[origem.caractere]
      if (!origem || !ch?.quad || ch.c.trim() === '') continue
      const lista = resultado.get(origem.pagina) ?? []
      lista.push([...ch.quad] as Quad)
      resultado.set(origem.pagina, lista)
    }
  }
  return resultado
}
