import { describe, expect, test } from 'vitest'
import { classificar } from './classificador'
import { Decisoes, chaveDe } from './decisoes'

const TEXTO =
  'Nome: Ana Souza, CPF 529.982.247-25. Testemunha: Ana Souza. ' +
  'Reunião com Paulo Lima em 10/09/2025. Paulo Lima assinou.'

const criar = () => new Decisoes(classificar(TEXTO), TEXTO)

describe('Decisoes', () => {
  test('certos começam sensíveis e dúvidas pendentes', () => {
    const d = criar()
    const porTipo = Object.fromEntries(d.grupos().map((g) => [g.ocorrencias[0].valor, d.decisaoDoGrupo(g.chave)]))
    expect(porTipo).toEqual({
      'Ana Souza': 'sensivel',
      '529.982.247-25': 'sensivel',
      'Paulo Lima': 'pendente',
      '10/09/2025': 'pendente',
    })
    expect(d.pendentes()).toBe(2)
  })

  test('agrupa ocorrências pelo valor normalizado', () => {
    const ana = criar().grupos().find((g) => g.chave === 'NOME:ANA SOUZA')!
    expect(ana.ocorrencias).toHaveLength(2)
  })

  test('pendentes vêm primeiro na lista', () => {
    expect(criar().grupos().slice(0, 2).map((g) => g.tipo)).toEqual(['NOME', 'DATA_NASCIMENTO'])
  })

  test('decidir grupo vale para todas as ocorrências', () => {
    const d = criar()
    d.decidirGrupo('NOME:PAULO LIMA', 'sensivel')
    expect(d.sensiveis().filter((a) => a.valor === 'Paulo Lima')).toHaveLength(2)
    expect(d.pendentes()).toBe(1)
  })

  test('exceção por ocorrência', () => {
    const d = criar()
    const ana = d.grupos().find((g) => g.chave === 'NOME:ANA SOUZA')!
    d.decidirOcorrencia(ana.ocorrencias[1], 'nao_sensivel')
    expect(d.sensiveis().filter((a) => a.valor === 'Ana Souza')).toHaveLength(1)
    expect(d.valoresParaVerificar()).not.toContain('Ana Souza')
    expect(d.valoresParaVerificar()).toContain('529.982.247-25')
  })

  test('decidir grupo apaga exceções antigas', () => {
    const d = criar()
    const ana = d.grupos().find((g) => g.chave === 'NOME:ANA SOUZA')!
    d.decidirOcorrencia(ana.ocorrencias[0], 'nao_sensivel')
    d.decidirGrupo(ana.chave, 'sensivel')
    expect(d.decisaoDaOcorrencia(ana.ocorrencias[0])).toBe('sensivel')
  })

  test('decidir tipo inteiro', () => {
    const d = criar()
    d.decidirTipo('DATA_NASCIMENTO', 'nao_sensivel')
    expect(d.decisaoDoGrupo('DATA_NASCIMENTO:2025-09-10')).toBe('nao_sensivel')
  })

  test('termo manual marca todas as ocorrências livres, sem caixa nem acento', () => {
    const d = criar()
    expect(d.adicionarTermo('REUNIAO')).toBe(1)
    const g = d.grupos().find((x) => x.tipo === 'MANUAL')!
    expect(g.ocorrencias[0].valor).toBe('Reunião')
    expect(d.decisaoDoGrupo(g.chave)).toBe('sensivel')
  })

  test('termo manual sobre trecho já sensível não duplica', () => {
    expect(criar().adicionarTermo('Ana Souza')).toBe(0)
  })

  test('termo manual sobre achado marcado como não sensível passa a remover', () => {
    const d = criar()
    d.decidirGrupo('NOME:PAULO LIMA', 'nao_sensivel')
    expect(d.adicionarTermo('Paulo')).toBe(2)
    expect(d.sensiveis().filter((a) => a.valor === 'Paulo Lima')).toHaveLength(2)
  })

  test('termo manual só casa palavra inteira', () => {
    const texto = 'banana com Mariana e Ana'
    const d = new Decisoes([], texto)
    expect(d.adicionarTermo('ana')).toBe(1)
    expect(d.sensiveis().map((a) => a.inicio)).toEqual([21])
  })

  test('termo manual casa mesmo quando quebra de linha ou tem espaço duplo', () => {
    const texto = 'Construtora Horizonte Ltda.\nPagamentos à Construtora\nHorizonte e à Construtora  Horizonte.'
    const d = new Decisoes([], texto)
    expect(d.adicionarTermo('Construtora Horizonte')).toBe(3)
    expect(d.grupos().filter((g) => g.tipo === 'MANUAL')).toHaveLength(1)
  })

  test('trecho selecionado vira achado manual sensível exatamente naquele intervalo', () => {
    const d = criar()
    const inicio = TEXTO.indexOf('Reunião')
    expect(d.adicionarTrecho(inicio, inicio + 'Reunião'.length)).toBe(1)
    const manual = d.sensiveis().filter((a) => a.tipo === 'MANUAL')
    expect(manual.map((a) => [a.valor, a.inicio])).toEqual([['Reunião', inicio]])
  })

  test('trecho sobre achado não sensível passa a remover só ele', () => {
    const d = criar()
    d.decidirGrupo('NOME:PAULO LIMA', 'nao_sensivel')
    const inicio = TEXTO.indexOf('Paulo Lima')
    expect(d.adicionarTrecho(inicio + 2, inicio + 5)).toBe(1)
    expect(d.sensiveis().filter((a) => a.valor === 'Paulo Lima').map((a) => a.inicio)).toEqual([inicio])
  })

  test('trecho só de espaços é ignorado', () => {
    const i = TEXTO.indexOf(' Testemunha')
    expect(criar().adicionarTrecho(i, i + 1)).toBe(0)
  })

  test('espaços nas pontas da seleção são descartados', () => {
    const d = criar()
    const inicio = TEXTO.indexOf(' Reunião')
    d.adicionarTrecho(inicio, inicio + ' Reunião '.length)
    expect(d.sensiveis().filter((a) => a.tipo === 'MANUAL').map((a) => a.valor)).toEqual(['Reunião'])
  })

  test('ocorrenciaEm acha o achado que cobre a posição', () => {
    const d = criar()
    const i = TEXTO.indexOf('529')
    expect(d.ocorrenciaEm(i + 3)?.valor).toBe('529.982.247-25')
    expect(d.ocorrenciaEm(0)).toBeUndefined()
  })

  test('chaveDe', () => {
    expect(chaveDe({ tipo: 'CPF', valorNormalizado: '1' })).toBe('CPF:1')
  })
})
