import { detectarTudo } from './detectores'
import type { Achado } from './tipos'

/**
 * Remove achados que se sobrepõem. Vence o de maior confiança; empate, o mais
 * longo; empate, o que chegou primeiro (ordem dos detectores). Resultado ordenado por posição.
 */
export function resolverSobreposicoes(achados: Achado[]): Achado[] {
  const ranqueados = achados
    .map((a, ordem) => ({ a, ordem }))
    .sort(
      (x, y) =>
        Number(y.a.confianca === 'certo') - Number(x.a.confianca === 'certo') ||
        y.a.fim - y.a.inicio - (x.a.fim - x.a.inicio) ||
        x.ordem - y.ordem,
    )
  const aceitos: Achado[] = []
  for (const { a } of ranqueados) {
    if (aceitos.every((b) => a.fim <= b.inicio || a.inicio >= b.fim)) aceitos.push(a)
  }
  return aceitos.sort((x, y) => x.inicio - y.inicio)
}

export function classificar(texto: string): Achado[] {
  return resolverSobreposicoes(detectarTudo(texto))
}
