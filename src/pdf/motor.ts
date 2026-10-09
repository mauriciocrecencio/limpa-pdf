// Toda a lógica que toca o MuPDF. Roda igual no Web Worker e no Node (testes).
import * as mupdf from 'mupdf'
import type { CaractereExtraido, PaginaExtraida, Quad, Retangulo, StatusPagina } from '../tipos'

export type FalhaAbertura = 'precisa_senha' | 'senha_errada' | 'corrompido'

/** Fração de caracteres sem mapeamento Unicode a partir da qual a página é ilegível. */
const LIMITE_ILEGIVEL = 0.3
/** 2x = 144 dpi no modo paranoico. */
const ESCALA_RASTER = 2

/**
 * O MuPDF apaga todo glifo cuja caixa encosta na área de redação, e as caixas
 * dos caracteres são altas (ascendente + descendente da fonte): em texto com
 * entrelinha apertada, a caixa de uma linha invade as vizinhas. Por isso a área
 * aplicada é só a faixa central do retângulo — ainda toca todos os glifos
 * marcados, mas nenhum vizinho de cima, de baixo ou dos lados.
 */
export function areaDeRedacao([x0, y0, x1, y1]: Retangulo): Retangulo {
  const folgaY = (y1 - y0) * 0.3
  const folgaX = Math.min(0.5, (x1 - x0) / 4)
  return [x0 + folgaX, y0 + folgaY, x1 - folgaX, y1 - folgaY]
}

export class SessaoPdf {
  private constructor(private readonly doc: mupdf.PDFDocument) {}

  static abrir(dados: Uint8Array, senha?: string): SessaoPdf | FalhaAbertura {
    let doc: mupdf.Document
    try {
      doc = mupdf.Document.openDocument(dados, 'application/pdf')
    } catch {
      return 'corrompido'
    }
    if (doc.needsPassword()) {
      if (senha === undefined) return 'precisa_senha'
      if (!doc.authenticatePassword(senha)) return 'senha_errada'
    }
    const pdf = doc.asPDF()
    if (!pdf) return 'corrompido'
    try {
      pdf.countPages()
    } catch {
      return 'corrompido'
    }
    return new SessaoPdf(pdf)
  }

  get totalPaginas(): number {
    return this.doc.countPages()
  }

  extrair(): PaginaExtraida[] {
    const paginas: PaginaExtraida[] = []
    for (let i = 0; i < this.doc.countPages(); i++) {
      const pagina = this.doc.loadPage(i)
      const [x0, y0, x1, y1] = pagina.getBounds()
      const caracteres: CaractereExtraido[] = []
      pagina.toStructuredText('preserve-whitespace').walk({
        onChar: (c, _origem, _fonte, _tamanho, quad) => caracteres.push({ c, quad: quad as Quad }),
        endLine: () => caracteres.push({ c: '\n', quad: null }),
      })
      paginas.push({ indice: i, largura: x1 - x0, altura: y1 - y0, status: statusDe(caracteres), caracteres })
      pagina.destroy()
    }
    return paginas
  }

  /** PNG da página, para a tela de revisão. */
  renderizar(indice: number, escala: number): Uint8Array {
    const pagina = this.doc.loadPage(indice)
    const pix = pagina.toPixmap(mupdf.Matrix.scale(escala, escala), mupdf.ColorSpace.DeviceRGB, false, true)
    const png = pix.asPNG().slice()
    pix.destroy()
    pagina.destroy()
    return png
  }

  /**
   * Aplica as redações, limpa metadados e devolve o PDF novo. Não altera esta
   * sessão: trabalha sobre uma cópia reaberta dos bytes atuais.
   */
  redigir(retangulos: Map<number, Retangulo[]>, paranoico: boolean): Uint8Array {
    // 'encrypt=none': a cópia sai sem a senha do original.
    const copia = new mupdf.PDFDocument(this.doc.saveToBuffer('encrypt=none').asUint8Array())
    for (const [indice, rs] of retangulos) {
      const pagina = copia.loadPage(indice)
      for (const r of rs) pagina.createAnnotation('Redact').setRect(areaDeRedacao(r))
      pagina.applyRedactions(
        true,
        mupdf.PDFPage.REDACT_IMAGE_PIXELS,
        mupdf.PDFPage.REDACT_LINE_ART_REMOVE_IF_COVERED,
        mupdf.PDFPage.REDACT_TEXT_REMOVE,
      )
    }
    limparMetadados(copia)
    const limpo = copia.saveToBuffer('encrypt=none,garbage=4,compress,sanitize').asUint8Array().slice()
    return paranoico ? rasterizar(limpo) : limpo
  }
}

function statusDe(caracteres: CaractereExtraido[]): StatusPagina {
  const visiveis = caracteres.filter((c) => c.c.trim() !== '')
  if (visiveis.length === 0) return 'imagem'
  const invalidos = visiveis.filter((c) => c.c === '�' || /[\u0000-\u0008\u000e-\u001f]/.test(c.c)).length
  return invalidos / visiveis.length > LIMITE_ILEGIVEL ? 'ilegivel' : 'texto'
}

/** Remove tudo que costuma carregar dado pessoal fora do conteúdo das páginas. */
function limparMetadados(doc: mupdf.PDFDocument) {
  const trailer = doc.getTrailer()
  trailer.delete('Info')
  const raiz = trailer.get('Root')
  for (const chave of ['Metadata', 'AcroForm', 'OpenAction', 'AA', 'PieceInfo', 'StructTreeRoot']) raiz.delete(chave)
  const nomes = raiz.get('Names')
  if (!nomes.isNull()) {
    nomes.delete('EmbeddedFiles')
    nomes.delete('JavaScript')
  }
  for (let i = 0; i < doc.countPages(); i++) {
    const pagina = doc.loadPage(i)
    for (const a of pagina.getAnnotations()) pagina.deleteAnnotation(a)
    const obj = pagina.getObject()
    for (const chave of ['Annots', 'Metadata', 'PieceInfo', 'AA']) obj.delete(chave)
    pagina.destroy()
  }
}

/** Modo paranoico: cada página vira uma imagem; não sobra texto nenhum. */
function rasterizar(dados: Uint8Array): Uint8Array {
  const origem = new mupdf.PDFDocument(dados)
  const destino = new mupdf.PDFDocument()
  for (let i = 0; i < origem.countPages(); i++) {
    const pagina = origem.loadPage(i)
    const [x0, y0, x1, y1] = pagina.getBounds()
    const [w, h] = [x1 - x0, y1 - y0]
    const pix = pagina.toPixmap(mupdf.Matrix.scale(ESCALA_RASTER, ESCALA_RASTER), mupdf.ColorSpace.DeviceRGB, false, true)
    const imagem = destino.addImage(new mupdf.Image(pix))
    const recursos = destino.addObject({ XObject: { Im0: imagem } })
    destino.insertPage(-1, destino.addPage([0, 0, w, h], 0, recursos, `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`))
    pix.destroy()
    pagina.destroy()
  }
  return destino.saveToBuffer('garbage=4,compress').asUint8Array().slice()
}

/**
 * Procura no PDF gerado cada valor que deveria ter sumido: no texto extraído
 * (com e sem espaços) e nos bytes descomprimidos. Devolve os que sobraram.
 */
export function verificarResiduos(dados: Uint8Array, valores: string[]): string[] {
  const doc = new mupdf.PDFDocument(dados)
  let texto = ''
  for (let i = 0; i < doc.countPages(); i++) {
    const pagina = doc.loadPage(i)
    texto += pagina.toStructuredText('preserve-whitespace').asText() + '\n'
    pagina.destroy()
  }
  const bruto = new TextDecoder('latin1').decode(doc.saveToBuffer('decompress').asUint8Array())
  const textoCompacto = texto.replace(/\s+/g, '')
  const ehPalavra = (v: string) => /^[\p{L}\s'’]+$/u.test(v)

  return valores.filter((v) => {
    const compacto = v.replace(/\s+/g, '')
    if (ehPalavra(v)) {
      // Nomes curtos ("Ana") aparecem dentro de outras palavras; exige fronteira.
      const re = new RegExp(`(?<!\\p{L})${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?!\\p{L})`, 'u')
      return re.test(texto) || (compacto.length >= 5 && bruto.includes(v))
    }
    return texto.includes(v) || textoCompacto.includes(compacto) || (compacto.length >= 5 && bruto.includes(v))
  })
}
