import { classificar } from './classificador'
import { Decisoes } from './decisoes'
import { normalizar, type TextoNormalizado } from './texto/normalizar'
import type { PaginaExtraida } from './tipos'

export interface Analise extends TextoNormalizado {
  paginas: PaginaExtraida[]
  decisoes: Decisoes
  /** Índices (base 0) das páginas que não deu para verificar: imagem ou texto ilegível. */
  naoVerificadas: number[]
  /** Páginas de texto com algum caractere sem mapeamento (U+FFFD): o que não deu para ler não foi verificado. */
  parciais: number[]
}

/** 'escaneado' quando nenhuma página tem texto aproveitável. */
export function analisar(paginas: PaginaExtraida[]): Analise | 'escaneado' {
  if (!paginas.some((p) => p.status === 'texto')) return 'escaneado'
  const { texto, mapa } = normalizar(paginas)
  return {
    paginas,
    texto,
    mapa,
    decisoes: new Decisoes(classificar(texto), texto),
    naoVerificadas: paginas.filter((p) => p.status !== 'texto').map((p) => p.indice),
    parciais: paginas.filter((p) => p.status === 'texto' && p.caracteres.some((c) => c.c === '\ufffd')).map((p) => p.indice),
  }
}
