import type { PaginaExtraida, Quad } from '../tipos'
import type { FalhaAbertura } from './motor'

export type Pedido =
  | { tipo: 'abrir'; dados: Uint8Array; senha?: string }
  | { tipo: 'extrair' }
  | { tipo: 'renderizar'; indice: number; escala: number }
  | { tipo: 'redigir'; areas: [number, Quad[]][]; paranoico: boolean; valores: string[] }

export interface Respostas {
  abrir: { ok: true; paginas: number; motivoRaster: string | null } | { ok: false; falha: FalhaAbertura }
  extrair: PaginaExtraida[]
  renderizar: Uint8Array
  redigir: { pdf: Uint8Array; residuos: string[] }
}

export type MensagemDoWorker =
  | { tipo: 'pronto' }
  | { tipo: 'resposta'; id: number; ok: true; resultado: unknown }
  | { tipo: 'resposta'; id: number; ok: false; erro: string }
