import { describe, expect, test } from 'vitest'
import { classificar } from '../classificador'
import { gerarTextoLimpo } from './texto'

describe('gerarTextoLimpo', () => {
  test('numera por tipo e repete o número para o mesmo valor', () => {
    const texto = 'Nome: Ana Souza, CPF 529.982.247-25. Nome: Bruno Dias, CPF 111.444.777-35. Ana Souza, CPF 52998224725.'
    expect(gerarTextoLimpo(texto, classificar(texto))).toBe(
      'Nome: [NOME_1], CPF [CPF_1]. Nome: [NOME_2], CPF [CPF_2]. [NOME_1], CPF [CPF_1].\n',
    )
  })
  test('marcação manual vira DADO', () => {
    const texto = 'código secreto XPTO'
    expect(
      gerarTextoLimpo(texto, [
        { tipo: 'MANUAL', valor: 'XPTO', valorNormalizado: 'xpto', inicio: 15, fim: 19, confianca: 'certo', motivo: '' },
      ]),
    ).toBe('código secreto [DADO_1]\n')
  })
  test('sem sensíveis devolve o texto', () => {
    expect(gerarTextoLimpo('nada aqui\n\n', [])).toBe('nada aqui\n')
  })
})
