import { describe, expect, test } from 'vitest'
import { detectarCoordenada, detectarIp } from './rede'

const resumo = (as: { valor: string; confianca: string }[]) => as.map((a) => [a.valor, a.confianca])

describe('detectarIp', () => {
  test('IPv4 com a palavra IP é certo', () => {
    expect(resumo(detectarIp('IP: 203.0.113.45'))).toEqual([['203.0.113.45', 'certo']])
  })
  test('IPv4 sem contexto é dúvida', () => {
    expect(resumo(detectarIp('acesso de 192.168.0.10 às 10h'))).toEqual([['192.168.0.10', 'duvida']])
  })
  test('octeto acima de 255 não é IP', () => {
    expect(detectarIp('IP 300.1.1.1')).toEqual([])
  })
  test('não pega pedaço de número pontuado maior', () => {
    expect(detectarIp('processo 1.2.3.4.5')).toEqual([])
  })
  test('IPv6 com contexto é certo', () => {
    expect(resumo(detectarIp('endereço IP 2001:db8:85a3::8a2e:370:7334.'))).toEqual([['2001:db8:85a3::8a2e:370:7334', 'certo']])
  })
  test('horário não é IPv6', () => {
    expect(detectarIp('às 10:30:45')).toEqual([])
  })
})

describe('detectarCoordenada', () => {
  test('latitude e longitude rotuladas são certas, cada uma', () => {
    expect(resumo(detectarCoordenada('latitude -10.12345678901234 e longitude -50.98765432109876'))).toEqual([
      ['-10.12345678901234', 'certo'],
      ['-50.98765432109876', 'certo'],
    ])
  })
  test('par "lat, long" sem rótulo é certo', () => {
    expect(resumo(detectarCoordenada('local: -23.550520, -46.633308'))).toEqual([['-23.550520, -46.633308', 'certo']])
  })
  test('graus, minutos e segundos', () => {
    expect(resumo(detectarCoordenada('posição 25°25\'51.3"S 49°15\'56.3"W'))).toEqual([
      ['25°25\'51.3"S', 'certo'],
      ['49°15\'56.3"W', 'certo'],
    ])
  })
  test('decimal solto sem rótulo é ignorado', () => {
    expect(detectarCoordenada('fator 12.345678')).toEqual([])
  })
  test('latitude fora da faixa é ignorada', () => {
    expect(detectarCoordenada('latitude 95.123456')).toEqual([])
  })
})
