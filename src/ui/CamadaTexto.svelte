<script lang="ts">
  import { intervaloDaSelecao } from '../texto/indice'
  import type { PaginaExtraida } from '../tipos'

  let {
    pagina,
    indices,
    onSelecao,
    onHover,
  }: {
    pagina: PaginaExtraida
    /** caractere da página -> posição no texto analisado */
    indices: Map<number, number>
    onSelecao: (inicio: number, fim: number, evento: MouseEvent) => void
    onHover: (indice: number | null, evento: MouseEvent) => void
  } = $props()

  let camada: HTMLElement

  // Um elemento transparente por caractere, na caixa dele: torna a imagem "selecionável".
  const caracteres = $derived(
    pagina.caracteres.flatMap((ch, k) => {
      const i = indices.get(k)
      if (!ch.quad || i === undefined || ch.c === '\n') return []
      const xs = [ch.quad[0], ch.quad[2], ch.quad[4], ch.quad[6]]
      const ys = [ch.quad[1], ch.quad[3], ch.quad[5], ch.quad[7]]
      const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      const { largura: L, altura: A } = pagina
      const estilo =
        `left:${(x0 / L) * 100}%;top:${(y0 / A) * 100}%;width:${((x1 - x0) / L) * 100}%;` +
        `height:${((y1 - y0) / A) * 100}%;font-size:${((y1 - y0) / L) * 100}cqw`
      return [{ c: ch.c, i, estilo }]
    }),
  )

  /**
   * O caractere conta só se a seleção cobre parte dele. containsNode(…, true)
   * também aceita o vizinho cuja borda apenas encosta no início ou no fim.
   */
  function coberto(intervalo: Range, span: HTMLElement): boolean {
    const t = span.firstChild
    if (!t?.textContent) return false
    const tamanho = t.textContent.length
    if (intervalo.comparePoint(t, tamanho) < 0 || intervalo.comparePoint(t, 0) > 0) return false
    if (intervalo.endContainer === t && intervalo.endOffset === 0) return false
    if (intervalo.startContainer === t && intervalo.startOffset === tamanho) return false
    return true
  }

  function soltar(e: MouseEvent) {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    const intervalo = sel.getRangeAt(0)
    const selecionados = [...camada.querySelectorAll<HTMLElement>('[data-i]')]
      .filter((s) => coberto(intervalo, s))
      .map((s) => Number(s.dataset.i))
    const trecho = intervaloDaSelecao(selecionados)
    if (trecho) onSelecao(trecho[0], trecho[1], e)
  }

  function mover(e: MouseEvent) {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')
    onHover(alvo ? Number(alvo.dataset.i) : null, e)
  }
</script>

<!-- Atalho de mouse; pelo teclado, as mesmas ações estão na lista lateral. -->
<!-- svelte-ignore a11y_mouse_events_have_key_events -->
<div
  class="camada-texto"
  bind:this={camada}
  role="presentation"
  onmouseup={soltar}
  onmouseover={mover}
  onmouseleave={(e) => onHover(null, e)}
>
  {#each caracteres as ch (ch.i)}<span data-i={ch.i} style={ch.estilo}>{ch.c}</span>{/each}
</div>
