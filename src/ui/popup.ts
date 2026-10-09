import type { Decisao } from '../decisoes'
import type { Achado } from '../tipos'

export type ConteudoPopup =
  | { tipo: 'selecao'; inicio: number; fim: number; texto: string }
  | { tipo: 'achado'; achado: Achado; decisao: Decisao }
