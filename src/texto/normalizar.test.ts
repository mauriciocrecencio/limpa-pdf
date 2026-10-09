import { describe, expect, test } from 'vitest'
import { paginaDe } from '../testes/paginas-falsas'
import { normalizar } from './normalizar'

describe('normalizar', () => {
  test('texto simples preserva origem', () => {
    const { texto, mapa } = normalizar([paginaDe(0, ['CPF 1'])])
    expect(texto).toBe('CPF 1\n')
    expect(mapa[4]).toEqual({ pagina: 0, caractere: 4 })
  })
  test('junta páginas com linha em branco e ignora páginas sem texto', () => {
    const { texto, mapa } = normalizar([paginaDe(0, ['a']), paginaDe(1, ['x'], 'imagem'), paginaDe(2, ['b'])])
    expect(texto).toBe('a\n\n\nb\n')
    expect(mapa[2]).toBeNull()
    expect(mapa[4]).toEqual({ pagina: 2, caractere: 0 })
  })
  test('CPF quebrado no fim da linha', () => {
    const { texto, mapa } = normalizar([paginaDe(0, ['CPF 529.982.247-', '25 fim'])])
    expect(texto).toBe('CPF 529.982.247-25 fim\n')
    expect(mapa[texto.indexOf('25')]).toEqual({ pagina: 0, caractere: 17 })
  })
  test('hifenização de palavra', () => {
    expect(normalizar([paginaDe(0, ['proces-', 'so'])]).texto).toBe('processo\n')
  })
  test('código quebrado num hífen seguido de letra mantém o hífen', () => {
    expect(normalizar([paginaDe(0, ['id 3f2a9c1e-8b4d-4e6f-', '9a7b-1c2d3e4f5a6b'])]).texto).toBe('id 3f2a9c1e-8b4d-4e6f-9a7b-1c2d3e4f5a6b\n')
  })
  test('hífen antes de maiúscula é mantido', () => {
    expect(normalizar([paginaDe(0, ['Rio-', 'Grande'])]).texto).toBe('Rio-\nGrande\n')
  })
  test('dígitos espaçados', () => {
    const { texto, mapa } = normalizar([paginaDe(0, ['CPF 5 2 9 . 9 8 2'])])
    expect(texto).toBe('CPF 529.982\n')
    expect(mapa[texto.indexOf('982')]).toEqual({ pagina: 0, caractere: 12 })
  })
  test('telefone com espaço legítimo não é colado', () => {
    expect(normalizar([paginaDe(0, ['(11) 98765-4321'])]).texto).toBe('(11) 98765-4321\n')
  })
  test('espaços repetidos e espaços estranhos', () => {
    expect(normalizar([paginaDe(0, ['a   b  '])]).texto).toBe('a b\n')
  })
})
