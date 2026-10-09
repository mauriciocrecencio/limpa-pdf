import { describe, expect, test } from 'vitest'
import { detectarCnh, detectarCnpj, detectarCpf, detectarPis, detectarRg, detectarTitulo } from './documentos'

const resumo = (as: { valor: string; confianca: string }[]) => as.map((a) => [a.valor, a.confianca])

describe('detectarCpf', () => {
  test('CPF formatado válido é certo', () => {
    const [a] = detectarCpf('CPF 529.982.247-25, residente')
    expect(a).toMatchObject({ tipo: 'CPF', valor: '529.982.247-25', valorNormalizado: '52998224725', confianca: 'certo', inicio: 4, fim: 18 })
  })
  test('CPF sem pontuação válido é certo', () => {
    expect(resumo(detectarCpf('cpf:52998224725'))).toEqual([['52998224725', 'certo']])
  })
  test('CPF formatado com verificador errado vira dúvida', () => {
    expect(resumo(detectarCpf('CPF 529.982.247-24'))).toEqual([['529.982.247-24', 'duvida']])
  })
  test('11 dígitos sem máscara e inválidos são ignorados', () => {
    expect(detectarCpf('protocolo 52998224724')).toEqual([])
  })
  test('sequência repetida é ignorada', () => {
    expect(detectarCpf('111.111.111-11')).toEqual([])
  })
  test('ponto final de frase não atrapalha', () => {
    expect(resumo(detectarCpf('inscrito no CPF 529.982.247-25.'))).toEqual([['529.982.247-25', 'certo']])
  })
  test('não pega pedaço de número maior', () => {
    expect(detectarCpf('0001234529982247250')).toEqual([])
  })
})

describe('detectarCnpj', () => {
  test('CNPJ numérico formatado', () => {
    expect(resumo(detectarCnpj('CNPJ 11.222.333/0001-81'))).toEqual([['11.222.333/0001-81', 'certo']])
  })
  test('CNPJ alfanumérico formatado', () => {
    expect(resumo(detectarCnpj('CNPJ 12.ABC.345/01DE-35'))).toEqual([['12.ABC.345/01DE-35', 'certo']])
  })
  test('CNPJ numérico sem pontuação', () => {
    expect(resumo(detectarCnpj('11222333000181'))).toEqual([['11222333000181', 'certo']])
  })
  test('formatado com verificador errado vira dúvida', () => {
    expect(resumo(detectarCnpj('11.222.333/0001-82'))).toEqual([['11.222.333/0001-82', 'duvida']])
  })
  test('palavra alfanumérica solta não é CNPJ', () => {
    expect(detectarCnpj('ABCDEFGHIJKL35')).toEqual([])
  })
})

describe('detectarPis', () => {
  test('PIS formatado válido', () => {
    expect(resumo(detectarPis('PIS 120.56412.54-5'))).toEqual([['120.56412.54-5', 'certo']])
  })
  test('PIS sem máscara precisa de contexto', () => {
    expect(detectarPis('número 12056412545')).toEqual([])
    expect(resumo(detectarPis('NIT: 12056412545'))).toEqual([['12056412545', 'certo']])
  })
})

describe('detectarTitulo', () => {
  test('com contexto é certo', () => {
    expect(resumo(detectarTitulo('Título de eleitor 0043 5687 0906'))).toEqual([['0043 5687 0906', 'certo']])
  })
  test('sem contexto é dúvida', () => {
    expect(resumo(detectarTitulo('código 004356870906'))).toEqual([['004356870906', 'duvida']])
  })
  test('inválido é ignorado', () => {
    expect(detectarTitulo('título 004356870907')).toEqual([])
  })
})

describe('detectarCnh', () => {
  test('só com contexto', () => {
    expect(detectarCnh('número 01234567890')).toEqual([])
    expect(resumo(detectarCnh('CNH nº 01234567890'))).toEqual([['01234567890', 'certo']])
  })
})

describe('detectarRg', () => {
  test('com contexto é certo', () => {
    expect(resumo(detectarRg('RG nº 12.345.678-9'))).toEqual([['12.345.678-9', 'certo']])
    expect(resumo(detectarRg('identidade MG-1.234.567'))).toEqual([['MG-1.234.567', 'certo']])
  })
  test('formato SP sem contexto é dúvida', () => {
    expect(resumo(detectarRg('documento 12.345.678-X'))).toEqual([['12.345.678-X', 'duvida']])
  })
  test('número qualquer sem contexto é ignorado', () => {
    expect(detectarRg('valor 1.234.567')).toEqual([])
  })
})
