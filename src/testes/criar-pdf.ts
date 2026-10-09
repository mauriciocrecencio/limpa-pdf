// Gera PDFs de teste com o próprio MuPDF. Só roda em Node (testes).
import * as mupdf from 'mupdf'

export interface OpcoesPdf {
  /** Uma lista de linhas por página. Página com `null` sai sem texto (simula escaneada). */
  paginas: (string[] | null)[]
  senha?: string
  autor?: string
  titulo?: string
  anexo?: { nome: string; conteudo: string }
}

const escapar = (s: string) => s.replace(/[\\()]/g, (c) => '\\' + c)

export function criarPdf(op: OpcoesPdf): Uint8Array {
  const doc = new mupdf.PDFDocument()
  const fonte = doc.addSimpleFont(new mupdf.Font('Helvetica'))
  const recursos = doc.addObject({ Font: { F1: fonte } })
  for (const linhas of op.paginas) {
    const conteudo = linhas
      ? 'BT /F1 11 Tf 14 TL 50 790 Td ' + linhas.map((l) => `(${escapar(l)}) Tj T*`).join(' ') + ' ET'
      : '0 0 1 rg 50 50 200 200 re f'
    // Latin-1 para que acentos casem com a codificação da fonte simples.
    doc.insertPage(-1, doc.addPage([0, 0, 595, 842], 0, recursos, Buffer.from(conteudo, 'latin1')))
  }
  if (op.autor) doc.setMetaData('info:Author', op.autor)
  if (op.titulo) doc.setMetaData('info:Title', op.titulo)
  if (op.autor) {
    doc.getTrailer().get('Root').put('Metadata', doc.addStream(`<x:xmpmeta>${op.autor}</x:xmpmeta>`, {}))
  }
  if (op.anexo) doc.addEmbeddedFile(op.anexo.nome, 'text/plain', op.anexo.conteudo, new Date(), new Date())
  const opcoes = op.senha ? `encrypt=aes-256,user-password=${op.senha},owner-password=${op.senha}` : ''
  return doc.saveToBuffer(opcoes).asUint8Array().slice()
}
