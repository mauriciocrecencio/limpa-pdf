import { describe, expect, test } from 'vitest'
import { detectarCartao, detectarConta, detectarPix } from './financeiro'

const resumo = (as: { valor: string; confianca: string }[]) => as.map((a) => [a.valor, a.confianca])

describe('detectarCartao', () => {
  test('cartão em grupos de 4', () => {
    expect(resumo(detectarCartao('cartão 4111 1111 1111 1111 val'))).toEqual([['4111 1111 1111 1111', 'certo']])
  })
  test('cartão com hífens', () => {
    expect(resumo(detectarCartao('5555-5555-5555-4444'))).toEqual([['5555-5555-5555-4444', 'certo']])
  })
  test('Luhn inválido é ignorado', () => {
    expect(detectarCartao('4111 1111 1111 1112')).toEqual([])
  })
})

describe('detectarPix', () => {
  const uuid = '123e4567-e89b-42d3-a456-426614174000'
  test('com contexto é certo', () => {
    expect(resumo(detectarPix(`chave PIX: ${uuid}`))).toEqual([[uuid, 'certo']])
  })
  test('sem contexto é dúvida', () => {
    expect(resumo(detectarPix(`id ${uuid}`))).toEqual([[uuid, 'duvida']])
  })
})

describe('detectarConta', () => {
  test('agência e conta viram dúvida', () => {
    expect(resumo(detectarConta('Agência 1234-5, Conta corrente nº 12.345-6'))).toEqual([
      ['1234-5', 'duvida'],
      ['12.345-6', 'duvida'],
    ])
  })
  test('c/c abreviado', () => {
    expect(resumo(detectarConta('c/c 98765-X'))).toEqual([['98765-X', 'duvida']])
  })
})
