// Toda a lógica que toca o MuPDF. Roda igual no Web Worker e no Node (testes).
import * as mupdf from 'mupdf'
import type { CaractereExtraido, PaginaExtraida, Quad, StatusPagina } from '../tipos'

export type FalhaAbertura = 'precisa_senha' | 'senha_errada' | 'corrompido'

/** Fração de caracteres sem mapeamento Unicode a partir da qual a página é ilegível. */
const LIMITE_ILEGIVEL = 0.3
/** 2x = 144 dpi no modo paranoico. */
const ESCALA_RASTER = 2

/** Chaves que sobrevivem no catálogo e nas páginas; todo o resto é descartado. */
const CATALOGO_PERMITIDO = new Set(['Type', 'Pages'])
const PAGINA_PERMITIDA = new Set([
  'Type', 'Parent', 'MediaBox', 'CropBox', 'BleedBox', 'TrimBox', 'ArtBox', 'Rotate', 'Resources', 'Contents', 'UserUnit', 'Group',
])

type Ponto = [number, number]
const ponto = (q: Quad, i: number): Ponto => [q[i * 2], q[i * 2 + 1]]
const misturar = (a: Ponto, b: Ponto, t: number): Ponto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/**
 * O MuPDF apaga todo glifo cuja caixa encosta na área de redação, e as caixas
 * dos caracteres são altas (ascendente + descendente da fonte): a de uma linha
 * invade as vizinhas. Por isso a área aplicada é o quad do caractere encolhido
 * no próprio eixo dele — 30% de cada lado na altura, 10% na largura. Funciona
 * para texto girado, inclinado e vertical, porque o eixo vem do quad.
 */
export function areaDeRedacao(q: Quad): Quad {
  const [ul, ur, ll, lr] = [ponto(q, 0), ponto(q, 1), ponto(q, 2), ponto(q, 3)]
  const [ul2, ll2, ur2, lr2] = [misturar(ul, ll, 0.3), misturar(ll, ul, 0.3), misturar(ur, lr, 0.3), misturar(lr, ur, 0.3)]
  return [
    ...misturar(ul2, ur2, 0.1), ...misturar(ur2, ul2, 0.1), ...misturar(ll2, lr2, 0.1), ...misturar(lr2, ll2, 0.1),
  ] as Quad
}

const contarVisiveis = (pagina: mupdf.Page, opcoes: string) => {
  let n = 0
  pagina.toStructuredText(opcoes).walk({ onChar: (c) => void (c.trim() && n++) })
  return n
}

export class SessaoPdf {
  private _motivoRaster: string | null | undefined

  private constructor(private readonly doc: mupdf.PDFDocument) {}

  /**
   * Conteúdo que a extração não enxerga não pode ser verificado nem redigido
   * com segurança; nesses casos o PDF limpo sai obrigatoriamente rasterizado
   * (a imagem só tem o que aparece na página). null = não precisa.
   */
  get motivoRaster(): string | null {
    if (this._motivoRaster === undefined) this._motivoRaster = this.calcularMotivoRaster()
    return this._motivoRaster
  }

  private calcularMotivoRaster(): string | null {
    if (!this.doc.getTrailer().get('Root').get('OCProperties').isNull()) return 'o PDF tem camadas (conteúdo que pode estar oculto)'
    for (let i = 0; i < this.doc.countPages(); i++) {
      const pagina = this.doc.loadPage(i)
      const fora = contarVisiveis(pagina, 'clip=no') > contarVisiveis(pagina, '')
      pagina.destroy()
      if (fora) return `a página ${i + 1} tem texto fora da área visível`
    }
    return null
  }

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
   * Aplica as redações (um quad por caractere), limpa metadados e devolve o PDF
   * novo. Não altera esta sessão: trabalha sobre uma cópia reaberta dos bytes atuais.
   */
  redigir(areas: Map<number, Quad[]>, paranoico: boolean): Uint8Array {
    // 'encrypt=none': a cópia sai sem a senha do original. slice(): a view aponta
    // para a memória do WASM, que pode ser realocada ao abrir a cópia.
    const copia = new mupdf.PDFDocument(this.doc.saveToBuffer('encrypt=none').asUint8Array().slice())
    for (const [indice, quads] of areas) {
      if (!quads.length) continue
      const pagina = copia.loadPage(indice)
      pagina.createAnnotation('Redact').setQuadPoints(quads.map(areaDeRedacao))
      pagina.applyRedactions(
        true,
        mupdf.PDFPage.REDACT_IMAGE_PIXELS,
        mupdf.PDFPage.REDACT_LINE_ART_REMOVE_IF_COVERED,
        mupdf.PDFPage.REDACT_TEXT_REMOVE,
      )
    }
    limparMetadados(copia)
    const limpo = copia.saveToBuffer('encrypt=none,garbage=4,compress,sanitize').asUint8Array().slice()
    return paranoico || this.motivoRaster ? rasterizar(limpo) : limpo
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
  manterSo(trailer.get('Root'), CATALOGO_PERMITIDO)
  for (let i = 0; i < doc.countPages(); i++) manterSo(doc.findPage(i), PAGINA_PERMITIDA)
}

/** Allow-list: apaga do dicionário toda chave fora de `permitidas`. */
function manterSo(dicionario: mupdf.PDFObject, permitidas: Set<string>) {
  const sobra: string[] = []
  dicionario.forEach((_v, chave) => {
    if (!permitidas.has(String(chave))) sobra.push(String(chave))
  })
  for (const chave of sobra) dicionario.delete(chave)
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

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Ponto dentro de quad convexo (ul, ur, ll, lr). */
function dentroDoQuad([x, y]: Ponto, q: Quad): boolean {
  const poligono = [ponto(q, 0), ponto(q, 1), ponto(q, 3), ponto(q, 2)]
  let sinal = 0
  for (let i = 0; i < 4; i++) {
    const [a, b] = [poligono[i], poligono[(i + 1) % 4]]
    const cruz = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])
    if (cruz === 0) continue
    if (sinal === 0) sinal = Math.sign(cruz)
    else if (Math.sign(cruz) !== sinal) return false
  }
  return true
}

const centro = (q: Quad): Ponto => [(q[0] + q[2] + q[4] + q[6]) / 4, (q[1] + q[3] + q[5] + q[7]) / 4]

/**
 * Procura no PDF gerado o que devia ter sumido:
 * - cada valor, no texto extraído (com e sem espaços) e nos bytes descomprimidos;
 * - qualquer caractere cujo centro ainda caia dentro de uma área redigida
 *   (pega sobra parcial que a busca por valor inteiro não vê).
 * Devolve uma descrição de cada coisa que sobrou.
 */
export function verificarResiduos(dados: Uint8Array, valores: string[], areas: Map<number, Quad[]> = new Map()): string[] {
  const doc = new mupdf.PDFDocument(dados)
  let texto = ''
  const sobras: string[] = []
  for (let i = 0; i < doc.countPages(); i++) {
    const pagina = doc.loadPage(i)
    const st = pagina.toStructuredText('preserve-whitespace,clip=no')
    texto += st.asText() + '\n'
    const alvo = (areas.get(i) ?? []).map(areaDeRedacao)
    if (alvo.length) {
      let dentro = ''
      st.walk({
        onChar: (c, _o, _f, _t, q) => {
          if (c.trim() && alvo.some((a) => dentroDoQuad(centro(q as Quad), a))) dentro += c
        },
      })
      if (dentro) sobras.push(`texto dentro de área marcada na página ${i + 1}: "${dentro}"`)
    }
    pagina.destroy()
  }
  const bruto = new TextDecoder('latin1').decode(doc.saveToBuffer('decompress').asUint8Array().slice())
  const textoCompacto = texto.replace(/\s+/g, '')
  const ehPalavra = (v: string) => /^[\p{L}\s'’]+$/u.test(v)

  const sobraValor = valores.filter((v) => {
    const compacto = v.replace(/\s+/g, '')
    if (ehPalavra(v)) {
      // Nomes aparecem dentro de outras palavras ("Maria" em "Mariana"); exige fronteira.
      const re = new RegExp(`(?<!\\p{L})${escapar(v).replace(/\s+/g, '\\s+')}(?!\\p{L})`, 'u')
      return re.test(texto) || (compacto.length >= 5 && re.test(bruto))
    }
    return texto.includes(v) || textoCompacto.includes(compacto) || (compacto.length >= 5 && bruto.includes(v))
  })
  return [...sobraValor, ...sobras]
}
