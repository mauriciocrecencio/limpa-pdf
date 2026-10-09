<script lang="ts">
  import type { ClientePdf } from '../pdf/cliente'
  import type { PaginaExtraida, Retangulo } from '../tipos'

  const ESCALA = 1.5

  let {
    cliente,
    pagina,
    sensivel,
    pendente,
  }: { cliente: ClientePdf; pagina: PaginaExtraida; sensivel: Retangulo[]; pendente: Retangulo[] } = $props()

  let elemento: HTMLElement
  let imagem = $state<string | null>(null)

  // Só renderiza a página quando ela aparece na tela.
  $effect(() => {
    let url: string | null = null
    const observador = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting || url) return
      observador.disconnect()
      const png = await cliente.pedir({ tipo: 'renderizar', indice: pagina.indice, escala: ESCALA })
      url = URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' }))
      imagem = url
    })
    observador.observe(elemento)
    return () => {
      observador.disconnect()
      if (url) URL.revokeObjectURL(url)
    }
  })

  const estilo = ([x0, y0, x1, y1]: Retangulo) =>
    `left:${(x0 / pagina.largura) * 100}%;top:${(y0 / pagina.altura) * 100}%;` +
    `width:${((x1 - x0) / pagina.largura) * 100}%;height:${((y1 - y0) / pagina.altura) * 100}%`
</script>

<figure class="pagina" bind:this={elemento} style="aspect-ratio:{pagina.largura}/{pagina.altura}">
  {#if imagem}<img src={imagem} alt="Página {pagina.indice + 1}" />{/if}
  {#each sensivel as r, i (i)}<span class="destaque sensivel" style={estilo(r)}></span>{/each}
  {#each pendente as r, i (i)}<span class="destaque pendente" style={estilo(r)}></span>{/each}
  {#if pagina.status !== 'texto'}<figcaption class="aviso">Página não verificada</figcaption>{/if}
</figure>
