import type { Achado, Confianca, TipoDado } from './tipos'

export type Decisao = 'sensivel' | 'nao_sensivel' | 'pendente'

export interface Grupo {
  chave: string
  tipo: TipoDado
  confianca: Confianca
  motivo: string
  ocorrencias: Achado[]
}

export const chaveDe = (a: Pick<Achado, 'tipo' | 'valorNormalizado'>) => `${a.tipo}:${a.valorNormalizado}`

const semAcentoMinusculo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * O que a pessoa decidiu sobre cada achado. A decisão vale por grupo (mesmo tipo
 * e mesmo valor normalizado) e pode ser trocada ocorrência por ocorrência.
 * Achados "certo" começam como sensíveis; "duvida" começam pendentes.
 */
export class Decisoes {
  private readonly porGrupo = new Map<string, Grupo>()
  private readonly decisaoGrupo = new Map<string, Decisao>()
  /** Exceções por ocorrência, indexadas pelo offset inicial. */
  private readonly decisaoOcorrencia = new Map<number, Decisao>()

  constructor(
    achados: Achado[],
    private readonly texto: string,
  ) {
    for (const a of achados) this.incluir(a)
  }

  private incluir(a: Achado) {
    const chave = chaveDe(a)
    let g = this.porGrupo.get(chave)
    if (!g) {
      g = { chave, tipo: a.tipo, confianca: a.confianca, motivo: a.motivo, ocorrencias: [] }
      this.porGrupo.set(chave, g)
    }
    if (!g.ocorrencias.some((o) => o.inicio === a.inicio)) g.ocorrencias.push(a)
    if (a.confianca === 'duvida') g.confianca = 'duvida'
    if (!this.decisaoGrupo.has(chave)) this.decisaoGrupo.set(chave, g.confianca === 'certo' ? 'sensivel' : 'pendente')
  }

  /** Dúvidas primeiro; dentro disso, ordem de aparição. */
  grupos(): Grupo[] {
    return [...this.porGrupo.values()].sort(
      (a, b) =>
        Number(this.decisaoDoGrupo(b.chave) === 'pendente') - Number(this.decisaoDoGrupo(a.chave) === 'pendente') ||
        a.ocorrencias[0].inicio - b.ocorrencias[0].inicio,
    )
  }

  decisaoDoGrupo(chave: string): Decisao {
    return this.decisaoGrupo.get(chave) ?? 'pendente'
  }

  decisaoDaOcorrencia(a: Achado): Decisao {
    return this.decisaoOcorrencia.get(a.inicio) ?? this.decisaoDoGrupo(chaveDe(a))
  }

  decidirGrupo(chave: string, d: Exclude<Decisao, 'pendente'>) {
    this.decisaoGrupo.set(chave, d)
    for (const o of this.porGrupo.get(chave)?.ocorrencias ?? []) this.decisaoOcorrencia.delete(o.inicio)
  }

  decidirOcorrencia(a: Achado, d: Exclude<Decisao, 'pendente'>) {
    this.decisaoOcorrencia.set(a.inicio, d)
  }

  decidirTipo(tipo: TipoDado, d: Exclude<Decisao, 'pendente'>) {
    for (const g of this.porGrupo.values()) if (g.tipo === tipo) this.decidirGrupo(g.chave, d)
  }

  /**
   * Marca como sensível toda ocorrência de `termo` como palavra inteira (sem
   * diferenciar caixa e acento). Se a ocorrência cai sobre um achado existente
   * que não ia ser removido, esse achado passa a ser removido. Devolve quantas
   * ocorrências passaram a ser removidas.
   */
  adicionarTermo(termo: string): number {
    const alvo = semAcentoMinusculo(termo.trim())
    if (!alvo) return 0
    // Converte caractere a caractere para manter os offsets alinhados com o texto original.
    const base = this.texto
      .split('')
      .map((c) => {
        const r = semAcentoMinusculo(c)
        return r.length === 1 ? r : c
      })
      .join('')
    const letraOuDigito = (c: string | undefined) => c !== undefined && /[\p{L}\d]/u.test(c)
    const existentes = [...this.porGrupo.values()].flatMap((g) => g.ocorrencias)
    let marcados = 0
    for (let i = base.indexOf(alvo); i !== -1; i = base.indexOf(alvo, i + 1)) {
      const fim = i + alvo.length
      if (letraOuDigito(base[i - 1]) || letraOuDigito(base[fim])) continue
      const sobrepostos = existentes.filter((o) => i < o.fim && fim > o.inicio)
      if (sobrepostos.length) {
        const aRemover = sobrepostos.filter((o) => this.decisaoDaOcorrencia(o) !== 'sensivel')
        for (const o of aRemover) this.decidirOcorrencia(o, 'sensivel')
        marcados += aRemover.length
        continue
      }
      const novo: Achado = {
        tipo: 'MANUAL',
        valor: this.texto.slice(i, fim),
        valorNormalizado: alvo,
        inicio: i,
        fim,
        confianca: 'certo',
        motivo: 'marcado manualmente',
      }
      this.incluir(novo)
      existentes.push(novo)
      marcados++
    }
    return marcados
  }

  pendentes(): number {
    return [...this.porGrupo.values()].filter((g) => this.decisaoDoGrupo(g.chave) === 'pendente').length
  }

  /** Todas as ocorrências que serão removidas, por posição. */
  sensiveis(): Achado[] {
    return [...this.porGrupo.values()]
      .flatMap((g) => g.ocorrencias)
      .filter((o) => this.decisaoDaOcorrencia(o) === 'sensivel')
      .sort((a, b) => a.inicio - b.inicio)
  }

  /**
   * Valores que não podem sobrar no PDF final: só de grupos com todas as
   * ocorrências sensíveis (se alguma ficou, o valor aparece de propósito).
   */
  valoresParaVerificar(): string[] {
    const valores = new Set<string>()
    for (const g of this.porGrupo.values()) {
      if (g.ocorrencias.every((o) => this.decisaoDaOcorrencia(o) === 'sensivel')) {
        for (const o of g.ocorrencias) valores.add(o.valor)
      }
    }
    return [...valores]
  }
}
