import { describe, expect, test } from 'vitest'
import { detectarNome } from './nome'

const resumo = (texto: string) => detectarNome(texto).map((a) => [a.valor, a.confianca])

describe('detectarNome', () => {
  test('rótulo "Nome:" dá certeza', () => {
    expect(resumo('Nome: João da Silva Pereira\nEndereço')).toEqual([['João da Silva Pereira', 'certo']])
  })
  test('qualificação depois do nome dá certeza', () => {
    expect(resumo('MARIA APARECIDA DOS SANTOS, brasileira, casada')).toEqual([['MARIA APARECIDA DOS SANTOS', 'certo']])
  })
  test('para antes de CPF', () => {
    expect(resumo('Requerente JOSE CARLOS LIMA CPF 529.982.247-25')).toEqual([['JOSE CARLOS LIMA', 'certo']])
  })
  test('tratamento "Sr." dá certeza mesmo com uma palavra', () => {
    expect(resumo('o Sr. Roberto compareceu')).toEqual([['Roberto', 'certo']])
  })
  test('nome e sobrenome sem contexto é dúvida', () => {
    expect(resumo('A reunião com Ana Beatriz terminou')).toEqual([['Ana Beatriz', 'duvida']])
  })
  test('palavra solta sem contexto é ignorada', () => {
    expect(resumo('A Rosa dos ventos aponta o norte')).toEqual([])
  })
  test('logradouro não é pessoa', () => {
    expect(resumo('Rua Santos Dumont, 100')).toEqual([])
    expect(resumo('Avenida Paulo Faccini')).toEqual([])
  })
  test('palavras comuns fora do dicionário não começam nome', () => {
    expect(resumo('Contrato de Prestação de Serviços')).toEqual([])
  })
  test('nome quebrado em duas linhas', () => {
    expect(resumo('Nome: Pedro Henrique\nAlves')).toEqual([['Pedro Henrique\nAlves', 'certo']])
  })
  test('normaliza acento e caixa', () => {
    expect(detectarNome('Nome: Conceição Araújo')[0].valorNormalizado).toBe('CONCEICAO ARAUJO')
  })
})
