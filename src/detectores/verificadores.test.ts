import { describe, expect, test } from 'vitest'
import { cnpjValido, cpfValido, luhnValido, pisValido, tituloValido } from './verificadores'

describe('cpfValido', () => {
  test('aceita CPF válido', () => expect(cpfValido('52998224725')).toBe(true))
  test('recusa dígito errado', () => expect(cpfValido('52998224724')).toBe(false))
  test('recusa repetido', () => expect(cpfValido('11111111111')).toBe(false))
  test('recusa tamanho errado', () => expect(cpfValido('5299822472')).toBe(false))
})

describe('cnpjValido', () => {
  test('aceita numérico', () => expect(cnpjValido('11222333000181')).toBe(true))
  test('aceita alfanumérico', () => expect(cnpjValido('12ABC34501DE35')).toBe(true))
  test('aceita alfanumérico minúsculo', () => expect(cnpjValido('12abc34501de35')).toBe(true))
  test('recusa dígito errado', () => expect(cnpjValido('11222333000182')).toBe(false))
  test('recusa repetido', () => expect(cnpjValido('00000000000000')).toBe(false))
})

describe('pisValido', () => {
  test('aceita PIS válido', () => expect(pisValido('12056412545')).toBe(true))
  test('recusa dígito errado', () => expect(pisValido('12056412546')).toBe(false))
})

describe('tituloValido', () => {
  test('aceita título válido', () => expect(tituloValido('004356870906')).toBe(true))
  test('recusa UF inexistente', () => expect(tituloValido('004356873006')).toBe(false))
  test('recusa dígito errado', () => expect(tituloValido('004356870907')).toBe(false))
})

describe('luhnValido', () => {
  test('aceita cartão de teste Visa', () => expect(luhnValido('4111111111111111')).toBe(true))
  test('recusa dígito errado', () => expect(luhnValido('4111111111111112')).toBe(false))
  test('recusa curto', () => expect(luhnValido('411111111111')).toBe(false))
})
