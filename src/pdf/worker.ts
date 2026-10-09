/// <reference lib="webworker" />
import { SessaoPdf, verificarResiduos } from './motor'
import type { MensagemDoWorker, Pedido, Respostas } from './protocolo'

let sessao: SessaoPdf | null = null

const enviar = (m: MensagemDoWorker, transferir: Transferable[] = []) => postMessage(m, transferir)

function exigirSessao(): SessaoPdf {
  if (!sessao) throw new Error('nenhum PDF aberto')
  return sessao
}

function tratar(p: Pedido): Respostas[Pedido['tipo']] {
  switch (p.tipo) {
    case 'abrir': {
      const r = SessaoPdf.abrir(p.dados, p.senha)
      if (typeof r === 'string') return { ok: false, falha: r }
      sessao = r
      return { ok: true, paginas: r.totalPaginas, motivoRaster: r.motivoRaster }
    }
    case 'extrair':
      return exigirSessao().extrair()
    case 'renderizar':
      return exigirSessao().renderizar(p.indice, p.escala)
    case 'redigir': {
      const areas = new Map(p.areas)
      const pdf = exigirSessao().redigir(areas, p.paranoico)
      return { pdf, residuos: verificarResiduos(pdf, p.valores, areas) }
    }
  }
}

/** Bytes grandes vão por transferência, sem cópia. */
function transferiveis(r: unknown): Transferable[] {
  if (r instanceof Uint8Array) return [r.buffer as ArrayBuffer]
  if (r && typeof r === 'object' && 'pdf' in r && r.pdf instanceof Uint8Array) return [r.pdf.buffer as ArrayBuffer]
  return []
}

self.onmessage = (e: MessageEvent<{ id: number; pedido: Pedido }>) => {
  const { id, pedido } = e.data
  try {
    const resultado = tratar(pedido)
    enviar({ tipo: 'resposta', id, ok: true, resultado }, transferiveis(resultado))
  } catch (erro) {
    enviar({ tipo: 'resposta', id, ok: false, erro: erro instanceof Error ? erro.message : String(erro) })
  }
}

// O import do mupdf acima só termina depois que o WASM carregou.
enviar({ tipo: 'pronto' })
