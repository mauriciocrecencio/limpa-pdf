import { describe, expect, test } from 'vitest'
import { detectarData } from './data'

describe('detectarData', () => {
  test('com "nascimento" é certo', () => {
    const [a] = detectarData('Data de nascimento: 15/03/1985')
    expect(a).toMatchObject({ valor: '15/03/1985', confianca: 'certo', valorNormalizado: '1985-03-15' })
  })
  test('nascida em', () => {
    expect(detectarData('nascida em 01.02.1990')[0].confianca).toBe('certo')
  })
  test('sem contexto é dúvida', () => {
    expect(detectarData('São Paulo, 10/09/2025')[0].confianca).toBe('duvida')
  })
  test('data impossível é ignorada', () => {
    expect(detectarData('32/13/1985')).toEqual([])
  })
  test('ano no futuro é ignorado', () => {
    expect(detectarData('vence em 10/10/2999')).toEqual([])
  })
})
