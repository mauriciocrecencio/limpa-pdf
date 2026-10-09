import { describe, expect, test } from 'vitest'
import { classificar } from '../classificador'
import { Decisoes } from '../decisoes'
import { retangulosDe } from '../saida/retangulos'
import { criarPdf } from '../testes/criar-pdf'
import { normalizar } from '../texto/normalizar'
import { SessaoPdf, areaDeRedacao, verificarResiduos } from './motor'

const abrir = (dados: Uint8Array, senha?: string) => {
  const s = SessaoPdf.abrir(dados, senha)
  if (typeof s === 'string') throw new Error(s)
  return s
}

/** Fluxo completo sem UI: extrai, detecta, aceita os certos e redige. */
function redigirTudo(dados: Uint8Array, paranoico = false) {
  const sessao = abrir(dados)
  const paginas = sessao.extrair()
  const { texto, mapa } = normalizar(paginas)
  const decisoes = new Decisoes(classificar(texto), texto)
  for (const g of decisoes.grupos()) decisoes.decidirGrupo(g.chave, 'sensivel')
  const pdf = sessao.redigir(retangulosDe(decisoes.sensiveis(), mapa, paginas), paranoico)
  return { pdf, valores: decisoes.valoresParaVerificar() }
}

const textoDe = (dados: Uint8Array) =>
  normalizar(abrir(dados).extrair()).texto

const DOC = criarPdf({
  paginas: [
    ['Nome: Joao da Silva, brasileiro, CPF 529.982.247-25', 'Telefone (11) 98765-4321'],
    ['Pagina dois sem nada sensivel'],
  ],
  autor: 'Joao da Silva',
  titulo: 'Contrato de Joao',
  anexo: { nome: 'dados.txt', conteudo: 'segredo 529.982.247-25' },
})

describe('SessaoPdf.abrir', () => {
  test('lixo é corrompido', () => {
    expect(SessaoPdf.abrir(new TextEncoder().encode('não sou pdf'))).toBe('corrompido')
  })
  test('PDF com senha pede senha e recusa senha errada', () => {
    const dados = criarPdf({ paginas: [['oi']], senha: 'abc' })
    expect(SessaoPdf.abrir(dados)).toBe('precisa_senha')
    expect(SessaoPdf.abrir(dados, 'xyz')).toBe('senha_errada')
    expect(abrir(dados, 'abc').totalPaginas).toBe(1)
  })
})

describe('SessaoPdf.extrair', () => {
  test('extrai texto com quads e marca páginas sem texto', () => {
    const paginas = abrir(criarPdf({ paginas: [['CPF 1'], null] })).extrair()
    expect(paginas.map((p) => p.status)).toEqual(['texto', 'imagem'])
    expect(paginas[0].caracteres.map((c) => c.c).join('')).toBe('CPF 1\n')
    expect(paginas[0].caracteres[0].quad).toHaveLength(8)
    expect(paginas[0].largura).toBe(595)
  })
})

describe('SessaoPdf.redigir', () => {
  test('remove os dados do texto e mantém o resto', () => {
    const { pdf } = redigirTudo(DOC)
    const texto = textoDe(pdf)
    expect(texto).not.toContain('529.982.247-25')
    expect(texto).not.toContain('98765-4321')
    expect(texto).not.toContain('Joao da Silva')
    expect(texto).toContain('Pagina dois sem nada sensivel')
  })
  test('não apaga texto das linhas vizinhas nem a pontuação ao lado', () => {
    const dados = criarPdf({
      paginas: [
        [
          'Nome: Joao da Silva, brasileiro, CPF 529.982.247-25',
          'Telefone (11) 98765-4321, e-mail joao@exemplo.com.br',
          'Reuniao com Paulo Lima em 10/09/2025.',
        ],
      ],
    })
    const { pdf } = redigirTudo(dados)
    // A extração quebra a linha onde ficou o buraco; compara sem espaços.
    expect(textoDe(pdf).replace(/\s+/g, ' ').trim()).toBe('Nome: , brasileiro, CPF Telefone , e-mail Reuniao com em .')
  })
  test('nada sobra nos bytes: metadados, XMP e anexos somem', () => {
    const { pdf, valores } = redigirTudo(DOC)
    expect(verificarResiduos(pdf, valores)).toEqual([])
    const bruto = new TextDecoder('latin1').decode(pdf)
    expect(bruto).not.toContain('Contrato de Joao')
    expect(bruto).not.toContain('dados.txt')
  })
  test('PDF com senha sai redigido e sem senha', () => {
    const dados = criarPdf({ paginas: [['CPF 529.982.247-25']], senha: 'abc' })
    const sessao = abrir(dados, 'abc')
    const paginas = sessao.extrair()
    const { texto, mapa } = normalizar(paginas)
    const pdf = sessao.redigir(retangulosDe(classificar(texto), mapa, paginas), false)
    expect(SessaoPdf.abrir(pdf)).toBeInstanceOf(SessaoPdf)
    expect(textoDe(pdf)).not.toContain('529')
  })
  test('modo paranoico não deixa texto nenhum', () => {
    const { pdf } = redigirTudo(DOC, true)
    const paginas = abrir(pdf).extrair()
    expect(paginas).toHaveLength(2)
    expect(paginas.every((p) => p.status === 'imagem')).toBe(true)
  })
  test('não altera a sessão original', () => {
    const sessao = abrir(DOC)
    const paginas = sessao.extrair()
    const { texto, mapa } = normalizar(paginas)
    sessao.redigir(retangulosDe(classificar(texto), mapa, paginas), false)
    expect(normalizar(sessao.extrair()).texto).toContain('529.982.247-25')
  })
})

describe('areaDeRedacao', () => {
  test('fica na faixa central do retângulo', () => {
    expect(areaDeRedacao([10, 100, 110, 120])).toEqual([10.5, 106, 109.5, 114])
  })
})

describe('verificarResiduos', () => {
  test('acusa valor que sobrou', () => {
    expect(verificarResiduos(DOC, ['529.982.247-25', 'inexistente'])).toEqual(['529.982.247-25'])
  })
  test('nome curto não casa dentro de outra palavra', () => {
    const dados = criarPdf({ paginas: [['Banana madura']] })
    expect(verificarResiduos(dados, ['Ana'])).toEqual([])
  })
})

describe('SessaoPdf.renderizar', () => {
  test('gera PNG', () => {
    const png = abrir(DOC).renderizar(0, 1)
    expect([...png.slice(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG')
  })
})
