import type { Achado } from '../tipos'

/** Texto em volta de um achado, para a pessoa decidir com contexto. */
export function trecho(texto: string, a: Achado, n = 30) {
  const limpa = (s: string) => s.replace(/\s+/g, ' ')
  const ini = Math.max(0, a.inicio - n)
  const fim = Math.min(texto.length, a.fim + n)
  return {
    antes: (ini > 0 ? '…' : '') + limpa(texto.slice(ini, a.inicio)),
    valor: limpa(a.valor),
    depois: limpa(texto.slice(a.fim, fim)) + (fim < texto.length ? '…' : ''),
  }
}
