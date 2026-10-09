import type { Achado } from '../tipos'
import { FIM_NUM, INICIO_NUM, buscar, contextoAntes, soDigitos } from './util'
import { luhnValido } from './verificadores'

const CARTAO = new RegExp(INICIO_NUM + String.raw`[2-6]\d{3}(?:[ -]?\d){9,15}` + FIM_NUM, 'gdu')

export function detectarCartao(texto: string): Achado[] {
  return buscar('CARTAO', CARTAO, texto, (valor) => {
    const d = soDigitos(valor)
    if (!luhnValido(d)) return null
    return { confianca: 'certo', motivo: 'número de cartão (Luhn válido)', valorNormalizado: d }
  })
}

const UUID = /(?<![\w-])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![\w-])/gdi

export function detectarPix(texto: string): Achado[] {
  return buscar('PIX', UUID, texto, (valor, inicio) => {
    const normalizado = valor.toLowerCase()
    if (/\b(pix|chave)\b/.test(contextoAntes(texto, inicio))) {
      return { confianca: 'certo', motivo: 'chave PIX aleatória', valorNormalizado: normalizado }
    }
    return { confianca: 'duvida', motivo: 'identificador que pode ser chave PIX', valorNormalizado: normalizado }
  })
}

const CONTA = new RegExp(
  String.raw`(?:ag[eê]ncia|\bag\.|\bconta(?:\s+corrente|\s+poupan[cç]a)?|\bc\/c)\s*(?:n[º°o.]*\s*)?:?\s*` +
    String.raw`(?<v>\d[\d.]{2,12}(?:-[\dXx])?)` +
    FIM_NUM,
  'gdiu',
)

export function detectarConta(texto: string): Achado[] {
  return buscar('CONTA_BANCARIA', CONTA, texto, (valor) => ({
    confianca: 'duvida',
    motivo: 'número após "agência" ou "conta"',
    valorNormalizado: valor.replace(/\./g, '').toUpperCase(),
  }))
}
