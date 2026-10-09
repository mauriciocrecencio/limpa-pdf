import { describe, expect, test } from 'vitest'
import { classificar } from '../classificador'
import { Decisoes } from '../decisoes'
import { quadsDe } from '../saida/retangulos'
import { criarPdf, pdfBruto } from '../testes/criar-pdf'
import * as mupdf from 'mupdf'
import { normalizar } from '../texto/normalizar'
import { SessaoPdf, areaDeRedacao, verificarResiduos } from './motor'
import type { Quad } from '../tipos'

const abrir = (dados: Uint8Array, senha?: string) => {
  const s = SessaoPdf.abrir(dados, senha)
  if (typeof s === 'string') throw new Error(s)
  return s
}

/** Fluxo completo sem UI: extrai, detecta, aceita tudo como sensível e redige. */
function redigirTudo(dados: Uint8Array, paranoico = false) {
  const sessao = abrir(dados)
  const paginas = sessao.extrair()
  const { texto, mapa } = normalizar(paginas)
  const decisoes = new Decisoes(classificar(texto), texto)
  for (const g of decisoes.grupos()) decisoes.decidirGrupo(g.chave, 'sensivel')
  const areas = quadsDe(decisoes.sensiveis(), mapa, paginas)
  const pdf = sessao.redigir(areas, paranoico)
  return { pdf, valores: decisoes.valoresParaVerificar(), areas, residuos: verificarResiduos(pdf, decisoes.valoresParaVerificar(), areas) }
}

const compacto = (s: string) => s.replace(/\s+/g, ' ').trim()
const brutoDe = (pdf: Uint8Array) => new TextDecoder('latin1').decode(new mupdf.PDFDocument(pdf).saveToBuffer('decompress').asUint8Array())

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
    const pdf = sessao.redigir(quadsDe(classificar(texto), mapa, paginas), false)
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
    sessao.redigir(quadsDe(classificar(texto), mapa, paginas), false)
    expect(normalizar(sessao.extrair()).texto).toContain('529.982.247-25')
  })
})

describe('areaDeRedacao', () => {
  test('encolhe o quad no próprio eixo do caractere', () => {
    // caractere horizontal: x 10..20, y 100..120
    expect(areaDeRedacao([10, 100, 20, 100, 10, 120, 20, 120])).toEqual([11, 106, 19, 106, 11, 114, 19, 114])
  })
  test('caractere girado 90° encolhe na direção certa', () => {
    // ul=(100,10) ur=(100,20) ll=(80,10) lr=(80,20): base vertical, altura no eixo x
    const q = areaDeRedacao([100, 10, 100, 20, 80, 10, 80, 20]).map((n) => Math.round(n * 10) / 10)
    expect(q).toEqual([94, 11, 94, 19, 86, 11, 86, 19])
  })
})

describe('redação em geometria não horizontal', () => {
  for (const graus of [30, 45, 60]) {
    test(`texto inclinado ${graus}° não deixa dígito do CPF`, () => {
      const r = (graus * Math.PI) / 180
      const [c, s] = [Math.cos(r).toFixed(4), Math.sin(r).toFixed(4)]
      const dados = pdfBruto(`BT /F1 11 Tf ${c} ${s} -${s} ${c} 100 300 Tm (CPF 529.982.247-25 fim) Tj ET`)
      const { pdf, residuos } = redigirTudo(dados)
      expect(textoDe(pdf)).not.toMatch(/\d/)
      expect(residuos).toEqual([])
    })
  }
  test('página com /Rotate 90 apaga letras estreitas e preserva a linha vizinha', () => {
    const dados = pdfBruto('BT /F1 11 Tf 50 700 Td (Nome: Lilia Ilit, brasileira) Tj 0 -13 Td (Linha vizinha de baixo) Tj ET', { rotate: 90 })
    const texto = compacto(textoDe(redigirTudo(dados).pdf))
    expect(texto).not.toMatch(/Lilia|Ilit|\bi\b|\bl\b/)
    expect(texto).toContain('Linha vizinha de baixo')
    expect(texto).toContain('brasileira')
  })
  test('carimbo vertical na margem', () => {
    const dados = pdfBruto('BT /F1 7 Tf 0 1 -1 0 580 100 Tm (Assinado por Nome: Lilia Ilit, brasileira) Tj 0 -9 Td (Linha vizinha) Tj ET')
    const texto = compacto(textoDe(redigirTudo(dados).pdf))
    expect(texto).not.toMatch(/Lilia|Ilit/)
    expect(texto).toContain('Linha vizinha')
  })
})

describe('limpeza estrutural', () => {
  test('catálogo fica só com Type e Pages: marcadores (UTF-16) somem', () => {
    const dados = pdfBruto('BT /F1 11 Tf 50 700 Td (Nome: Joao da Silva, CPF 529.982.247-25) Tj ET', {
      ajustar: (doc) => {
        const raiz = doc.getTrailer().get('Root')
        const item = doc.addObject({ Title: doc.newString('Contrato João da Silva 529.982.247-25') })
        const outlines = doc.addObject({ Type: 'Outlines', First: item, Last: item, Count: 1 })
        item.put('Parent', outlines)
        raiz.put('Outlines', outlines)
        raiz.put('PageLabels', doc.addObject({ Nums: [0, { P: doc.newString('Joao') }] }))
      },
    })
    const { pdf } = redigirTudo(dados)
    const raiz = new mupdf.PDFDocument(pdf).getTrailer().get('Root')
    const chaves: string[] = []
    raiz.forEach((_v, k) => chaves.push(String(k)))
    expect(chaves.sort()).toEqual(['Pages', 'Type'])
    expect(brutoDe(pdf)).not.toContain('Silva')
  })
  test('miniatura da página (/Thumb) some', () => {
    const dados = pdfBruto('BT /F1 11 Tf 50 700 Td (CPF 529.982.247-25) Tj ET', {
      ajustar: (doc, pagina) => {
        const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 10, 10], false)
        pix.clear(255)
        pagina.put('Thumb', doc.addImage(new mupdf.Image(pix)))
      },
    })
    expect(new mupdf.PDFDocument(redigirTudo(dados).pdf).findPage(0).get('Thumb').isNull()).toBe(true)
  })
  test('PDF grande (25 MB) é redigido sem erro de buffer', () => {
    const doc = new mupdf.PDFDocument()
    const fonte = doc.addSimpleFont(new mupdf.Font('Helvetica'))
    const ruido = new Uint8Array(24 * 1024 * 1024)
    for (let i = 0; i < ruido.length; i++) ruido[i] = (i * 2654435761) >>> 24
    const img = doc.addRawStream(ruido, { Type: 'XObject', Subtype: 'Image', Width: 4096, Height: 2048, ColorSpace: 'DeviceRGB', BitsPerComponent: 8 })
    const recursos = doc.addObject({ Font: { F1: fonte }, XObject: { Im: img } })
    doc.insertPage(-1, doc.addPage([0, 0, 595, 842], 0, recursos, 'q 100 0 0 50 0 0 cm /Im Do Q BT /F1 11 Tf 50 700 Td (CPF 529.982.247-25) Tj ET'))
    const { pdf } = redigirTudo(doc.saveToBuffer('').asUint8Array().slice())
    expect(textoDe(pdf)).not.toContain('529')
  }, 60_000)
})

describe('conteúdo que a extração não vê', () => {
  const CPF_OCULTO = '111.444.777-35'
  const comCamadaOculta = () =>
    pdfBruto(`BT /F1 11 Tf 50 700 Td (Nome: Joao da Silva) Tj ET /OC /OC1 BDC BT /F1 11 Tf 50 600 Td (CPF ${CPF_OCULTO}) Tj ET EMC`, {
      ajustar: (doc, pagina) => {
        const g = doc.addObject({ Type: 'OCG', Name: 'Camada' })
        doc.getTrailer().get('Root').put('OCProperties', doc.addObject({ OCGs: [g], D: { OFF: [g] } }))
        pagina.get('Resources').put('Properties', { OC1: g })
      },
    })
  test('camada oculta obriga rasterização e some do arquivo', () => {
    const dados = comCamadaOculta()
    expect(abrir(dados).motivoRaster).toMatch(/camada/)
    const { pdf } = redigirTudo(dados, false)
    expect(brutoDe(pdf)).not.toContain(CPF_OCULTO)
    expect(abrir(pdf).extrair().every((p) => p.status === 'imagem')).toBe(true)
  })
  test('texto fora da área visível obriga rasterização', () => {
    const dados = pdfBruto(`BT /F1 11 Tf 50 700 Td (visivel) Tj 0 100 Td (CPF ${CPF_OCULTO}) Tj ET`, { crop: [0, 0, 595, 750] })
    expect(abrir(dados).motivoRaster).toMatch(/fora/)
    expect(brutoDe(redigirTudo(dados, false).pdf)).not.toContain(CPF_OCULTO)
  })
  test('PDF comum não exige rasterização', () => {
    expect(abrir(DOC).motivoRaster).toBeNull()
  })
})

describe('verificação geométrica', () => {
  test('acusa texto que sobrou dentro de uma área marcada (ActualText)', () => {
    const dados = pdfBruto('/Span <</ActualText (Joao da Silva CPF 529.982.247-25)>> BDC BT /F1 11 Tf 50 700 Td (Nome: Joao da Silva, CPF 529.982.247-25) Tj ET EMC')
    expect(redigirTudo(dados).residuos.length).toBeGreaterThan(0)
  })
  test('área sem texto restante passa', () => {
    expect(redigirTudo(DOC).residuos).toEqual([])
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
  test('nome dentro de palavra maior não é resíduo nem nos bytes', () => {
    const dados = criarPdf({ paginas: [['Mariana e Robertinho']] })
    expect(verificarResiduos(dados, ['Maria', 'Roberti'])).toEqual([])
  })
})

describe('SessaoPdf.renderizar', () => {
  test('gera PNG', () => {
    const png = abrir(DOC).renderizar(0, 1)
    expect([...png.slice(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG')
  })
})
