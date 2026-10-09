import type { PaginaExtraida } from '../tipos'

/** Página falsa: cada linha vira caracteres com quad sintético, '\n' sem quad entre linhas. */
export function paginaDe(indice: number, linhas: string[], status: PaginaExtraida['status'] = 'texto'): PaginaExtraida {
  const caracteres: PaginaExtraida['caracteres'] = []
  linhas.forEach((linha, l) => {
    ;[...linha].forEach((c, x) => {
      const [x0, y0] = [10 + x * 6, 10 + l * 14]
      caracteres.push({ c, quad: [x0, y0, x0 + 6, y0, x0, y0 + 12, x0 + 6, y0 + 12] })
    })
    caracteres.push({ c: '\n', quad: null })
  })
  return { indice, largura: 595, altura: 842, status, caracteres }
}
