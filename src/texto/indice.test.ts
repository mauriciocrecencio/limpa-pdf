import { describe, expect, test } from 'vitest'
import { paginaDe } from '../testes/paginas-falsas'
import { indicesPorPagina, intervaloDaSelecao } from './indice'
import { normalizar } from './normalizar'

describe('indicesPorPagina', () => {
  test('cada caractere da página aponta para sua posição no texto analisado', () => {
    const paginas = [paginaDe(0, ['ab']), paginaDe(1, ['cd'])]
    const { texto, mapa } = normalizar(paginas)
    const idx = indicesPorPagina(mapa)
    expect(texto[idx.get(1)!.get(1)!]).toBe('d')
    expect(idx.get(0)!.get(0)).toBe(0)
  })
  test('caracteres descartados na normalização não aparecem', () => {
    const paginas = [paginaDe(0, ['proces-', 'so'])]
    const idx = indicesPorPagina(normalizar(paginas).mapa).get(0)!
    expect(idx.has(6)).toBe(false) // o hífen da quebra de linha
    expect(idx.has(8)).toBe(true) // o "s" de "so"
  })
})

describe('intervaloDaSelecao', () => {
  test('do menor índice ao maior, fim exclusivo', () => {
    expect(intervaloDaSelecao([7, 5, 6])).toEqual([5, 8])
  })
  test('seleção vazia', () => {
    expect(intervaloDaSelecao([])).toBeNull()
  })
})
