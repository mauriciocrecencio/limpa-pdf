import type { PaginaExtraida, PosicaoOrigem } from '../tipos'

export interface TextoNormalizado {
  texto: string
  /** mapa[i] diz de onde veio o caractere i do texto; null para separadores sintéticos. */
  mapa: (PosicaoOrigem | null)[]
}

const ESPACOS_ESTRANHOS = /[\t  -​ 　]/

/**
 * Junta as páginas de texto num texto só, pronto para os detectores, sem perder
 * a origem de cada caractere: desfaz número quebrado no fim da linha
 * ("247-\n25"), hifenização ("proces-\nso"), dígitos espaçados ("1 2 3 . 4")
 * e espaços repetidos.
 */
export function normalizar(paginas: PaginaExtraida[]): TextoNormalizado {
  let cs: string[] = []
  let mapa: (PosicaoOrigem | null)[] = []
  for (const p of paginas) {
    if (p.status !== 'texto') continue
    if (cs.length) {
      cs.push('\n', '\n')
      mapa.push(null, null)
    }
    p.caracteres.forEach((ch, i) => {
      cs.push(ESPACOS_ESTRANHOS.test(ch.c) ? ' ' : ch.c)
      mapa.push({ pagina: p.indice, caractere: i })
    })
  }

  const filtrar = (manter: boolean[]) => {
    cs = cs.filter((_, i) => manter[i])
    mapa = mapa.filter((_, i) => manter[i])
  }

  // 1. Quebras de linha no meio de números e palavras hifenizadas.
  {
    const manter = cs.map(() => true)
    for (let i = 1; i < cs.length - 1; i++) {
      if (cs[i] !== '\n' || cs[i - 1] === '\n' || cs[i + 1] === '\n') continue
      const [a, b] = [cs[i - 1], cs[i + 1]]
      if (/[\d.\/-]/.test(a) && /\d/.test(b)) manter[i] = false
      else if (a === '-' && /\p{L}/u.test(cs[i - 2] ?? '') && /\p{Ll}/u.test(b)) {
        // Palavra com dígito antes do hífen é código (UUID, protocolo): o hífen é dele.
        let k = i - 2
        while (k >= 0 && /[\p{L}\d]/u.test(cs[k])) k--
        const codigo = /\d/.test(cs.slice(k + 1, i - 1).join(''))
        manter[i] = false
        if (!codigo) manter[i - 1] = false
      }
    }
    filtrar(manter)
  }

  // 2. Dígitos espaçados: "1 2 3 . 4 5 6" -> "123.456".
  {
    const manter = cs.map(() => true)
    for (const m of cs.join('').matchAll(/(?<!\S)(?:[\d.\/-] ){3,}[\d.\/-](?!\S)/g)) {
      for (let i = m.index; i < m.index + m[0].length; i++) if (cs[i] === ' ') manter[i] = false
    }
    filtrar(manter)
  }

  // 3. Espaços repetidos e espaço antes de quebra de linha.
  {
    const manter = cs.map((c, i) => !(c === ' ' && (cs[i + 1] === ' ' || cs[i + 1] === '\n')))
    filtrar(manter)
  }

  return { texto: cs.join(''), mapa }
}
