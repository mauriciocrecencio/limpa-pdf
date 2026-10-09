import { describe, expect, test } from 'vitest'
import { classificar, resolverSobreposicoes } from './classificador'
import type { Achado } from './tipos'

const achado = (p: Partial<Achado>): Achado => ({
  tipo: 'CPF', valor: '', valorNormalizado: '', inicio: 0, fim: 1, confianca: 'certo', motivo: '', ...p,
})

describe('resolverSobreposicoes', () => {
  test('certo vence dúvida', () => {
    const r = resolverSobreposicoes([
      achado({ tipo: 'TELEFONE', inicio: 0, fim: 11, confianca: 'duvida' }),
      achado({ tipo: 'CPF', inicio: 0, fim: 11, confianca: 'certo' }),
    ])
    expect(r.map((a) => a.tipo)).toEqual(['CPF'])
  })
  test('mesma confiança: o mais longo vence', () => {
    const r = resolverSobreposicoes([
      achado({ tipo: 'CEP', inicio: 2, fim: 5 }),
      achado({ tipo: 'CARTAO', inicio: 0, fim: 10 }),
    ])
    expect(r.map((a) => a.tipo)).toEqual(['CARTAO'])
  })
  test('empate total: o primeiro vence', () => {
    const r = resolverSobreposicoes([achado({ tipo: 'CNH' }), achado({ tipo: 'CPF' })])
    expect(r.map((a) => a.tipo)).toEqual(['CNH'])
  })
  test('sem sobreposição mantém todos, ordenados', () => {
    const r = resolverSobreposicoes([achado({ inicio: 5, fim: 8 }), achado({ inicio: 0, fim: 5 })])
    expect(r.map((a) => a.inicio)).toEqual([0, 5])
  })
})

describe('classificar', () => {
  test('documento realista', () => {
    const texto =
      'Nome: João da Silva, brasileiro, CPF 529.982.247-25, RG nº 12.345.678-9, ' +
      'residente na Rua Santos Dumont, 100, CEP 01310-100, tel. (11) 98765-4321, e-mail joao@exemplo.com.br. ' +
      'São Paulo, 10/09/2025.'
    expect(classificar(texto).map((a) => [a.tipo, a.valor, a.confianca])).toEqual([
      ['NOME', 'João da Silva', 'certo'],
      ['CPF', '529.982.247-25', 'certo'],
      ['RG', '12.345.678-9', 'certo'],
      ['CEP', '01310-100', 'certo'],
      ['TELEFONE', '(11) 98765-4321', 'certo'],
      ['EMAIL', 'joao@exemplo.com.br', 'certo'],
      ['DATA_NASCIMENTO', '10/09/2025', 'duvida'],
    ])
  })
  test('UUID, coordenadas e IP no mesmo texto', () => {
    const texto =
      'Pedido 3f2a9c1e-8b4d-4e6f-9a7b-1c2d3e4f5a6b. ' +
      'Localização: latitude -10.12345678901234 e longitude -50.98765432109876. IP: 203.0.113.45'
    expect(classificar(texto).map((a) => [a.tipo, a.valor])).toEqual([
      ['PIX', '3f2a9c1e-8b4d-4e6f-9a7b-1c2d3e4f5a6b'],
      ['COORDENADA', '-10.12345678901234'],
      ['COORDENADA', '-50.98765432109876'],
      ['IP', '203.0.113.45'],
    ])
  })
  test('11 dígitos que são CPF válido não viram telefone', () => {
    expect(classificar('52998224725').map((a) => a.tipo)).toEqual(['CPF'])
  })
})
