import { expect, test } from 'vitest'
import type { Achado } from '../tipos'
import { trecho } from './trecho'

test('trecho corta, marca reticências e achata quebras de linha', () => {
  const texto = 'aaaa bbbb Fulano\nde Tal cccc dddd'
  const a = { inicio: 10, fim: 23, valor: 'Fulano\nde Tal' } as Achado
  expect(trecho(texto, a, 5)).toEqual({ antes: '…bbbb ', valor: 'Fulano de Tal', depois: ' cccc…' })
})
