import type { Achado } from '../tipos'
import { FIM_NUM, INICIO_NUM, buscar, contextoAntes, soDigitos, todosIguais } from './util'

const EMAIL = /(?<![\w.+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?![\w-])/gd

export function detectarEmail(texto: string): Achado[] {
  return buscar('EMAIL', EMAIL, texto, (valor) => ({
    confianca: 'certo',
    motivo: 'endereço de e-mail',
    valorNormalizado: valor.toLowerCase(),
  }))
}

const TELEFONE = new RegExp(
  INICIO_NUM +
    String.raw`(?<v>(?:\+?55\s?)?(?:\(\d{2}\)\s?|\d{2}\s?)?(?:9\s?\d{4}|[2-5]\d{3})[-\s]?\d{4})` +
    FIM_NUM,
  'gdu',
)

export function detectarTelefone(texto: string): Achado[] {
  return buscar('TELEFONE', TELEFONE, texto, (valor) => {
    const d = soDigitos(valor)
    if (todosIguais(d)) return null
    const normalizado = d.length > 11 && d.startsWith('55') ? d.slice(2) : d
    if (normalizado.length >= 10 && /[-\s()]/.test(valor)) {
      return { confianca: 'certo', motivo: 'telefone com DDD', valorNormalizado: normalizado }
    }
    return { confianca: 'duvida', motivo: 'pode ser telefone', valorNormalizado: normalizado }
  })
}

const CEP = new RegExp(INICIO_NUM + String.raw`\d{2}\.?\d{3}-?\d{3}` + FIM_NUM, 'gdu')

export function detectarCep(texto: string): Achado[] {
  return buscar('CEP', CEP, texto, (valor, inicio) => {
    const d = soDigitos(valor)
    if (todosIguais(d)) return null
    if (/\bcep\b[^\d]{0,5}$/.test(contextoAntes(texto, inicio, 15))) {
      return { confianca: 'certo', motivo: 'CEP', valorNormalizado: d }
    }
    if (/^\d{5}-\d{3}$/.test(valor)) return { confianca: 'duvida', motivo: 'formato de CEP', valorNormalizado: d }
    return null
  })
}
