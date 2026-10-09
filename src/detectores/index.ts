import type { Achado, Detector } from '../tipos'
import { detectarCep, detectarEmail, detectarTelefone } from './contato'
import { detectarData } from './data'
import { detectarCnh, detectarCnpj, detectarCpf, detectarPis, detectarRg, detectarTitulo } from './documentos'
import { detectarCartao, detectarConta, detectarPix } from './financeiro'
import { detectarNome } from './nome'
import { detectarCoordenada, detectarIp } from './rede'

/** A ordem desempata sobreposições de mesma confiança e mesmo tamanho: quem vem antes ganha. */
export const DETECTORES: Detector[] = [
  detectarEmail,
  detectarCnh,
  detectarPis,
  detectarCpf,
  detectarCnpj,
  detectarCartao,
  detectarTitulo,
  detectarRg,
  detectarPix,
  detectarIp,
  detectarCoordenada,
  detectarTelefone,
  detectarCep,
  detectarData,
  detectarConta,
  detectarNome,
]

export function detectarTudo(texto: string): Achado[] {
  return DETECTORES.flatMap((d) => d(texto))
}
