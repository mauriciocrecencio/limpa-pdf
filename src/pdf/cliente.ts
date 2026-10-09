import type { MensagemDoWorker, Pedido, Respostas } from './protocolo'

/** Fala com o Web Worker do MuPDF por promessas. Um PDF aberto por vez. */
export class ClientePdf {
  private readonly worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  private proximoId = 1
  private readonly pendentes = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()
  /** Resolve quando o WASM carregou; rejeita se o navegador não conseguir carregar o worker. */
  readonly pronto: Promise<void>

  constructor() {
    this.pronto = new Promise((resolve, reject) => {
      this.worker.addEventListener('error', (e) => reject(new Error(e.message || 'falha ao carregar o motor de PDF')))
      this.worker.addEventListener('message', (e: MessageEvent<MensagemDoWorker>) => {
        const m = e.data
        if (m.tipo === 'pronto') return resolve()
        const p = this.pendentes.get(m.id)
        if (!p) return
        this.pendentes.delete(m.id)
        if (m.ok) p.resolve(m.resultado)
        else p.reject(new Error(m.erro))
      })
    })
  }

  async pedir<T extends Pedido['tipo']>(pedido: Extract<Pedido, { tipo: T }>): Promise<Respostas[T]> {
    await this.pronto
    const id = this.proximoId++
    return new Promise((resolve, reject) => {
      this.pendentes.set(id, { resolve: resolve as (v: unknown) => void, reject })
      this.worker.postMessage({ id, pedido })
    })
  }
}
