import type { Achado, Confianca, TipoDado } from '../tipos'

export const soDigitos = (s: string): string => s.replace(/\D/g, '')

export const todosIguais = (s: string): boolean => /^(.)\1*$/.test(s)

export const semAcento = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Até `n` caracteres antes de `inicio`, minúsculos e sem acento. */
export const contextoAntes = (texto: string, inicio: number, n = 40): string =>
  semAcento(texto.slice(Math.max(0, inicio - n), inicio).toLowerCase())

/** Até `n` caracteres depois de `fim`, minúsculos e sem acento. */
export const contextoDepois = (texto: string, fim: number, n = 40): string =>
  semAcento(texto.slice(fim, fim + n).toLowerCase())

interface Candidato {
  confianca: Confianca
  motivo: string
  valorNormalizado: string
}

/**
 * Roda `re` (precisa das flags `g` e `d`) sobre o texto. Para cada match, `avaliar`
 * decide se vira achado. O trecho usado é o grupo nomeado `v` quando existir;
 * senão, o match inteiro.
 */
export function buscar(
  tipo: TipoDado,
  re: RegExp,
  texto: string,
  avaliar: (valor: string, inicio: number, fim: number, m: RegExpExecArray) => Candidato | null,
): Achado[] {
  const achados: Achado[] = []
  for (const m of texto.matchAll(re)) {
    const [inicio, fim] = m.indices?.groups?.v ?? m.indices![0]!
    const valor = texto.slice(inicio, fim)
    const c = avaliar(valor, inicio, fim, m)
    if (c) achados.push({ tipo, valor, inicio, fim, ...c })
  }
  return achados
}

/** Fronteiras para números: não colar em letra/dígito nem continuar uma sequência pontuada. */
export const INICIO_NUM = String.raw`(?<![\p{L}\d])(?<!\d[.\/-])`
export const FIM_NUM = String.raw`(?![\p{L}\d])(?![.\/-]\d)`
