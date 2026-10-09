import { describe, expect, test } from 'vitest'
import { classificar } from '../classificador'
import { paginaDe } from '../testes/paginas-falsas'
import { normalizar } from '../texto/normalizar'
import { retangulosDe } from './retangulos'

describe('retangulosDe', () => {
  test('um retângulo por achado em uma linha', () => {
    const paginas = [paginaDe(0, ['CPF 529.982.247-25'])]
    const { texto, mapa } = normalizar(paginas)
    const r = retangulosDe(classificar(texto), mapa, paginas)
    // caractere 4 começa em x=34; 14 caracteres de 6pt => até 118.
    expect(r.get(0)).toEqual([[34, 10, 118, 22]])
  })
  test('achado quebrado em duas linhas vira dois retângulos', () => {
    const paginas = [paginaDe(0, ['CPF 529.982.247-', '25 ok'])]
    const { texto, mapa } = normalizar(paginas)
    const r = retangulosDe(classificar(texto), mapa, paginas)
    expect(r.get(0)).toEqual([
      [34, 10, 106, 22],
      [10, 24, 22, 36],
    ])
  })
  test('páginas diferentes ficam separadas', () => {
    const paginas = [paginaDe(0, ['x']), paginaDe(3, ['CPF 529.982.247-25'])]
    const { texto, mapa } = normalizar(paginas)
    const r = retangulosDe(classificar(texto), mapa, paginas)
    expect([...r.keys()]).toEqual([3])
  })
})
