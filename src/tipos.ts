export type TipoDado =
  | 'CPF' | 'CNPJ' | 'RG' | 'CNH' | 'PIS' | 'TITULO_ELEITOR'
  | 'TELEFONE' | 'EMAIL' | 'CEP' | 'CARTAO' | 'PIX' | 'CONTA_BANCARIA'
  | 'DATA_NASCIMENTO' | 'NOME' | 'IP' | 'COORDENADA' | 'MANUAL'

export type Confianca = 'certo' | 'duvida'

export interface Achado {
  tipo: TipoDado
  /** Trecho exatamente como aparece no texto normalizado. */
  valor: string
  /** Chave de agrupamento: o mesmo dado escrito de jeitos diferentes tem o mesmo valor normalizado. */
  valorNormalizado: string
  /** Offset inicial (inclusivo) no texto normalizado. */
  inicio: number
  /** Offset final (exclusivo) no texto normalizado. */
  fim: number
  confianca: Confianca
  /** Explicação curta mostrada na lista de revisão. */
  motivo: string
}

export type Detector = (texto: string) => Achado[]

/** [x0, y0, x1, y1] em pontos PDF, origem no canto superior esquerdo (espaço do MuPDF). */
export type Retangulo = [number, number, number, number]

/** Quad do MuPDF: ul, ur, ll, lr (x, y cada). */
export type Quad = [number, number, number, number, number, number, number, number]

export interface CaractereExtraido {
  c: string
  /** null para quebras de linha sintéticas. */
  quad: Quad | null
}

export type StatusPagina = 'texto' | 'imagem' | 'ilegivel'

export interface PaginaExtraida {
  indice: number
  largura: number
  altura: number
  status: StatusPagina
  caracteres: CaractereExtraido[]
}

export interface PosicaoOrigem {
  pagina: number
  caractere: number
}
