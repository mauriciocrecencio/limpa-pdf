<script lang="ts">
  import { chaveDe, type Decisoes } from '../decisoes'
  import type { ClientePdf } from '../pdf/cliente'
  import type { Achado, PaginaExtraida, Retangulo } from '../tipos'
  import CamadaTexto from './CamadaTexto.svelte'
  import type { ConteudoPopup } from './popup'
  import PopupPagina from './PopupPagina.svelte'
  import { varrer } from './varrer'

  const ESCALA = 1.5
  /** Tempo para o mouse sair do destaque e chegar ao pop-up sem ele sumir. */
  const ATRASO_FECHAR = 300

  let {
    cliente,
    pagina,
    sensivel,
    pendente,
    foco,
    indices,
    texto,
    decisoes,
    versao,
    onMudou,
  }: {
    cliente: ClientePdf
    pagina: PaginaExtraida
    sensivel: Retangulo[]
    pendente: Retangulo[]
    /** Onde está o item que a pessoa aponta na lista lateral. */
    foco: { chave: string; retangulos: Retangulo[] } | null
    indices: Map<number, number>
    texto: string
    decisoes: Decisoes
    versao: number
    onMudou: () => void
  } = $props()

  let elemento: HTMLElement
  let imagem = $state<string | null>(null)

  type Aberto =
    | { tipo: 'selecao'; inicio: number; fim: number; x: number; y: number }
    | { tipo: 'achado'; achado: Achado; x: number; y: number }
  let aberto = $state<Aberto | null>(null)
  let timerFechar: ReturnType<typeof setTimeout> | undefined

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

  // Chave estável por retângulo (com sufixo se dois coincidirem), para o Svelte saber qual tarja é nova.
  const tarjas = $derived.by(() => {
    const vistas = new Map<string, number>()
    return sensivel.map((r) => {
      const base = r.join()
      const n = vistas.get(base) ?? 0
      vistas.set(base, n + 1)
      return { r, chave: `${base}#${n}` }
    })
  })

  const estilo = ([x0, y0, x1, y1]: Retangulo) =>
    `left:${(x0 / pagina.largura) * 100}%;top:${(y0 / pagina.altura) * 100}%;` +
    `width:${((x1 - x0) / pagina.largura) * 100}%;height:${((y1 - y0) / pagina.altura) * 100}%`

  const posicao = (e: MouseEvent) => {
    const r = elemento.getBoundingClientRect()
    return { x: e.clientX - r.left + 8, y: e.clientY - r.top + 14 }
  }

  const conteudo = $derived.by((): ConteudoPopup | null => {
    void versao
    if (!aberto) return null
    if (aberto.tipo === 'selecao') {
      return { tipo: 'selecao', inicio: aberto.inicio, fim: aberto.fim, texto: texto.slice(aberto.inicio, aberto.fim).replace(/\s+/g, ' ').trim() }
    }
    return { tipo: 'achado', achado: aberto.achado, decisao: decisoes.decisaoDoGrupo(chaveDe(aberto.achado)) }
  })

  function fechar() {
    clearTimeout(timerFechar)
    aberto = null
  }
  const fecharDepois = () => {
    clearTimeout(timerFechar)
    timerFechar = setTimeout(() => {
      if (aberto?.tipo === 'achado') aberto = null
    }, ATRASO_FECHAR)
  }

  function selecionou(inicio: number, fim: number, e: MouseEvent) {
    clearTimeout(timerFechar)
    aberto = { tipo: 'selecao', inicio, fim, ...posicao(e) }
  }

  function passou(indice: number | null, e: MouseEvent) {
    // Botão pressionado: a pessoa está selecionando, não explorando os destaques.
    if (aberto?.tipo === 'selecao' || e.buttons !== 0) return
    const achado = indice === null ? undefined : decisoes.ocorrenciaEm(indice)
    if (!achado) return fecharDepois()
    clearTimeout(timerFechar)
    if (aberto?.tipo !== 'achado' || aberto.achado !== achado) aberto = { tipo: 'achado', achado, ...posicao(e) }
  }

  function agir(f: () => void) {
    f()
    onMudou()
  }

  function marcar(f: () => void) {
    agir(f)
    window.getSelection()?.removeAllRanges()
    fechar()
  }
</script>

<svelte:window onmousedown={() => aberto && fechar()} />

<figure class="pagina" bind:this={elemento} style="aspect-ratio:{pagina.largura}/{pagina.altura}">
  {#if imagem}<img src={imagem} alt="Página {pagina.indice + 1}" />{/if}
  <!-- Chave pelas coordenadas: só a tarja nova anima, as que já estavam ficam paradas. -->
  {#each tarjas as t (t.chave)}<span class="destaque sensivel" style={estilo(t.r)} transition:varrer></span>{/each}
  {#each pendente as r, i (i)}<span class="destaque pendente" style={estilo(r)}></span>{/each}
  {#if foco}
    {#each foco.retangulos as r, i (`${foco.chave}#${i}`)}<span class="destaque foco" style={estilo(r)}></span>{/each}
  {/if}
  <CamadaTexto {pagina} {indices} onSelecao={selecionou} onHover={passou} />
  {#if aberto && conteudo}
    {@const a = aberto}
    <PopupPagina
      {conteudo}
      x={a.x}
      y={a.y}
      onMarcarTrecho={() => a.tipo === 'selecao' && marcar(() => decisoes.adicionarTrecho(a.inicio, a.fim))}
      onMarcarTodas={() => conteudo.tipo === 'selecao' && marcar(() => decisoes.adicionarTermo(conteudo.texto))}
      onDecidir={(d) => a.tipo === 'achado' && agir(() => decisoes.decidirGrupo(chaveDe(a.achado), d))}
      onFechar={fechar}
      onEntrar={() => clearTimeout(timerFechar)}
      onSair={() => a.tipo === 'achado' && fecharDepois()}
    />
  {/if}
  {#if pagina.status !== 'texto'}<figcaption class="aviso">Página não verificada</figcaption>{/if}
</figure>
