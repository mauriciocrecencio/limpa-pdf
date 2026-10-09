import type { Achado } from '../tipos'
import { FIM_NUM, INICIO_NUM, buscar, contextoAntes, soDigitos, todosIguais } from './util'
import { cnpjValido, cpfValido, pisValido, tituloValido } from './verificadores'

const re = (corpo: string) => new RegExp(INICIO_NUM + corpo + FIM_NUM, 'gdu')

const CPF = re(String.raw`\d{3}\.?\d{3}\.?\d{3}-?\d{2}`)
const CPF_FORMATADO = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/

export function detectarCpf(texto: string): Achado[] {
  return buscar('CPF', CPF, texto, (valor) => {
    const d = soDigitos(valor)
    if (todosIguais(d)) return null
    if (cpfValido(d)) return { confianca: 'certo', motivo: 'CPF com dígito verificador válido', valorNormalizado: d }
    if (CPF_FORMATADO.test(valor)) {
      return { confianca: 'duvida', motivo: 'formato de CPF, mas dígito verificador inválido', valorNormalizado: d }
    }
    return null
  })
}

const CNPJ = re(String.raw`[A-Za-z0-9]{2}\.?[A-Za-z0-9]{3}\.?[A-Za-z0-9]{3}\/?[A-Za-z0-9]{4}-?\d{2}`)
const CNPJ_FORMATADO = /^[A-Za-z0-9]{2}\.[A-Za-z0-9]{3}\.[A-Za-z0-9]{3}\/[A-Za-z0-9]{4}-\d{2}$/

export function detectarCnpj(texto: string): Achado[] {
  return buscar('CNPJ', CNPJ, texto, (valor) => {
    const c = valor.replace(/[.\/-]/g, '').toUpperCase()
    const formatado = CNPJ_FORMATADO.test(valor)
    // Sem pontuação, só aceita o CNPJ numérico: 14 letras e dígitos soltos são quase sempre outra coisa.
    if (!formatado && !/^\d{14}$/.test(c)) return null
    if (todosIguais(c)) return null
    if (cnpjValido(c)) return { confianca: 'certo', motivo: 'CNPJ com dígito verificador válido', valorNormalizado: c }
    if (formatado && /^\d+$/.test(c)) {
      return { confianca: 'duvida', motivo: 'formato de CNPJ, mas dígito verificador inválido', valorNormalizado: c }
    }
    return null
  })
}

const PIS = re(String.raw`\d{3}\.?\d{5}\.?\d{2}-?\d`)
const PIS_FORMATADO = /^\d{3}\.\d{5}\.\d{2}-\d$/
const CONTEXTO_PIS = /\b(pis|pasep|nit|nis)\b/

export function detectarPis(texto: string): Achado[] {
  return buscar('PIS', PIS, texto, (valor, inicio) => {
    const d = soDigitos(valor)
    // 11 dígitos soltos são do CPF; só vira PIS com a máscara própria ou com a palavra por perto.
    if (!PIS_FORMATADO.test(valor) && !CONTEXTO_PIS.test(contextoAntes(texto, inicio))) return null
    if (pisValido(d)) return { confianca: 'certo', motivo: 'PIS/PASEP/NIT com dígito verificador válido', valorNormalizado: d }
    return null
  })
}

const TITULO = re(String.raw`\d{4}\s?\d{4}\s?\d{4}`)
const CONTEXTO_TITULO = /(titulo|eleitor|inscricao eleitoral)/

export function detectarTitulo(texto: string): Achado[] {
  return buscar('TITULO_ELEITOR', TITULO, texto, (valor, inicio) => {
    const d = soDigitos(valor)
    if (!tituloValido(d)) return null
    if (CONTEXTO_TITULO.test(contextoAntes(texto, inicio))) {
      return { confianca: 'certo', motivo: 'título de eleitor válido', valorNormalizado: d }
    }
    return { confianca: 'duvida', motivo: '12 dígitos que batem com título de eleitor', valorNormalizado: d }
  })
}

const CNH = re(String.raw`\d{11}`)
const CONTEXTO_CNH = /(cnh|habilitacao|registro nacional)/

export function detectarCnh(texto: string): Achado[] {
  return buscar('CNH', CNH, texto, (valor, inicio) => {
    if (todosIguais(valor) || !CONTEXTO_CNH.test(contextoAntes(texto, inicio))) return null
    return { confianca: 'certo', motivo: 'número após menção à CNH', valorNormalizado: valor }
  })
}

const RG = re(String.raw`(?:[A-Za-z]{2}-?)?\d{1,2}\.?\d{3}\.?\d{3}(?:-?[\dXx])?`)
const RG_SP = /^\d{2}\.\d{3}\.\d{3}-[\dXx]$/
const CONTEXTO_RG = /(\brg\b|r\.g\.|identidade)[^\d]{0,15}$/

export function detectarRg(texto: string): Achado[] {
  return buscar('RG', RG, texto, (valor, inicio) => {
    const normalizado = valor.replace(/[.\-\s]/g, '').toUpperCase()
    if (todosIguais(soDigitos(valor))) return null
    if (CONTEXTO_RG.test(contextoAntes(texto, inicio, 30))) {
      return { confianca: 'certo', motivo: 'número após menção ao RG', valorNormalizado: normalizado }
    }
    if (RG_SP.test(valor)) return { confianca: 'duvida', motivo: 'formato comum de RG', valorNormalizado: normalizado }
    return null
  })
}
