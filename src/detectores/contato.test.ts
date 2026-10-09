import { describe, expect, test } from 'vitest'
import { detectarCep, detectarEmail, detectarTelefone } from './contato'

const resumo = (as: { valor: string; confianca: string }[]) => as.map((a) => [a.valor, a.confianca])

describe('detectarEmail', () => {
  test('e-mail com subdomínio', () => {
    expect(resumo(detectarEmail('Contato: joao.silva+x@mail.empresa.com.br.'))).toEqual([['joao.silva+x@mail.empresa.com.br', 'certo']])
  })
  test('normaliza para minúsculas', () => {
    expect(detectarEmail('JOAO@EXEMPLO.COM')[0].valorNormalizado).toBe('joao@exemplo.com')
  })
})

describe('detectarTelefone', () => {
  test('celular com DDD entre parênteses é certo', () => {
    expect(resumo(detectarTelefone('Tel: (11) 98765-4321'))).toEqual([['(11) 98765-4321', 'certo']])
  })
  test('com +55 é certo e normaliza sem o 55', () => {
    const [a] = detectarTelefone('+55 11 98765-4321')
    expect(a).toMatchObject({ valor: '+55 11 98765-4321', confianca: 'certo', valorNormalizado: '11987654321' })
  })
  test('fixo com DDD é certo', () => {
    expect(resumo(detectarTelefone('fone (21) 3456-7890'))).toEqual([['(21) 3456-7890', 'certo']])
  })
  test('sem DDD é dúvida', () => {
    expect(resumo(detectarTelefone('ligar 98765-4321'))).toEqual([['98765-4321', 'duvida']])
  })
  test('só dígitos é dúvida', () => {
    expect(resumo(detectarTelefone('11987654321'))).toEqual([['11987654321', 'duvida']])
  })
})

describe('detectarCep', () => {
  test('com a palavra CEP é certo', () => {
    expect(resumo(detectarCep('CEP: 01310-100'))).toEqual([['01310-100', 'certo']])
    expect(resumo(detectarCep('CEP 01.310-100'))).toEqual([['01.310-100', 'certo']])
  })
  test('formatado sem contexto é dúvida', () => {
    expect(resumo(detectarCep('São Paulo 01310-100'))).toEqual([['01310-100', 'duvida']])
  })
  test('8 dígitos soltos sem contexto são ignorados', () => {
    expect(detectarCep('pedido 01310100')).toEqual([])
  })
})
