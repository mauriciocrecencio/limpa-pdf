<script lang="ts">
  import type { Analise } from '../analise'
  import { chaveDe } from '../decisoes'
  import type { ClientePdf } from '../pdf/cliente'
  import type { Retangulo } from '../tipos'
  import { retangulosDe } from '../saida/retangulos'
  import { indicesPorPagina } from '../texto/indice'
  import ListaAchados from './ListaAchados.svelte'
  import PaginaVisual from './PaginaVisual.svelte'
  import Saida from './Saida.svelte'
  import { Check, ChevronDown, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from '@lucide/svelte'

  let {
    analise,
    motivoRaster,
    cliente,
    arquivo,
    aviso,
  }: { analise: Analise; motivoRaster: string | null; cliente: ClientePdf; arquivo: string; aviso: string } = $props()

  // Decisoes é uma classe mutável; `versao` avisa o Svelte que algo mudou.
  let versao = $state(0)
  const mudou = () => versao++

  const totalPendentes = $derived.by(() => {
    void versao
    return analise.decisoes.pendentes()
  })
  const totalDecididos = $derived.by(() => {
    void versao
    const d = analise.decisoes
    return d.grupos().filter((g) => d.decisaoDoGrupo(g.chave) !== 'pendente').length
  })

  /*
   * Esquerda = o que falta decidir; direita = o que já foi decidido e o resultado.
   * Abre o lado que tem trabalho: com pendências, a esquerda; sem, a direita.
   */
  // svelte-ignore state_referenced_locally
  let esquerdaAberta = $state(analise.decisoes.pendentes() > 0)
  // svelte-ignore state_referenced_locally
  let direitaAberta = $state(analise.decisoes.pendentes() === 0)
  let decididosAbertos = $state(false)

  // Decidiu o último item: a esquerda já cumpriu o papel; a direita traz o resultado.
  // svelte-ignore state_referenced_locally
  let pendentesAntes = analise.decisoes.pendentes()
  $effect(() => {
    const agora = totalPendentes
    if (pendentesAntes > 0 && agora === 0) {
      esquerdaAberta = false
      direitaAberta = true
    }
    pendentesAntes = agora
  })

  /*
   * Item apontado na lista: a página destaca onde ele está e, se estiver fora
   * da tela, rola até lá. Só com mouse; no toque, tocar num item não pode
   * arrastar a página para longe da lista.
   */
  let foco = $state<string | null>(null)
  const ponteiroFino = matchMedia('(hover: hover) and (pointer: fine)').matches
  const focar = (chave: string | null) => {
    if (ponteiroFino) foco = chave
  }
  // Decidir tira o item da lista sem disparar mouseleave.
  $effect(() => {
    void versao
    foco = null
  })
  const focados = $derived.by(() => {
    if (!foco) return new Map<number, Retangulo[]>()
    const g = analise.decisoes.grupos().find((g) => g.chave === foco)
    return g ? retangulosDe(g.ocorrencias, analise.mapa, analise.paginas) : new Map<number, Retangulo[]>()
  })

  const fimDaRolagem = () =>
    new Promise<void>((pronto) => {
      const t = setTimeout(pronto, 800)
      addEventListener('scrollend', () => (clearTimeout(t), pronto()), { once: true })
    })

  $effect(() => {
    const chave = foco
    if (!chave) return
    // Pequena espera: passar o mouse de relance pela lista não sai rolando a página.
    const timer = setTimeout(async () => {
      const alvos = [...document.querySelectorAll<HTMLElement>('.destaque.foco')]
      if (!alvos.length) return
      const caixa = alvos[0].getBoundingClientRect()
      const topo = 56 + 24
      if (caixa.top >= topo && caixa.bottom <= innerHeight - 24) return // já está à vista
      const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches
      alvos[0].scrollIntoView({ block: 'center', behavior: reduzir ? 'auto' : 'smooth' })
      await fimDaRolagem()
      if (foco !== chave) return
      // A entrada do destaque tocou fora da tela; repete agora que dá para ver.
      const quadros = reduzir
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }]
      for (const el of alvos) el.animate(quadros, { duration: 360, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    }, 140)
    return () => clearTimeout(timer)
  })

  const indices = $derived(indicesPorPagina(analise.mapa))
  const SEM_INDICES = new Map<number, number>()

  const destaques = $derived.by(() => {
    void versao
    const d = analise.decisoes
    const todas = d.grupos().flatMap((g) => g.ocorrencias)
    const com = (decisao: string) => todas.filter((o) => d.decisaoDaOcorrencia(o) === decisao)
    return {
      sensivel: retangulosDe(com('sensivel'), analise.mapa, analise.paginas),
      // O item apontado deixa o amarelo: o azul do foco aparece puro, sem se misturar.
      pendente: retangulosDe(com('pendente').filter((o) => chaveDe(o) !== foco), analise.mapa, analise.paginas),
    }
  })
</script>

<div class="revisao">
  <aside class="lado esquerda" class:aberta={esquerdaAberta} aria-label="Precisam da sua decisão">
    {#if esquerdaAberta}
      <div class="painel-rolagem">
        <button class="recolher" aria-label="Recolher pendentes" title="Recolher" aria-expanded="true" onclick={() => (esquerdaAberta = false)}>
          <PanelLeftClose size={16} aria-hidden="true" />
        </button>
        <ListaAchados decisoes={analise.decisoes} texto={analise.texto} {versao} onMudou={mudou} onFoco={focar} parte="pendentes" />
      </div>
    {:else}
      <button class="trilho-lado" aria-label="Mostrar pendentes" title="Mostrar pendentes" aria-expanded="false" onclick={() => (esquerdaAberta = true)}>
        <PanelLeftOpen size={18} aria-hidden="true" />
        <span class="rotulo-lado">Pendentes</span>
        {#if totalPendentes}
          <span class="contagem pendente"><span class="pulso" aria-hidden="true"></span>{totalPendentes}</span>
        {:else}
          <span class="contagem ok"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>
        {/if}
      </button>
    {/if}
  </aside>

  <section class="mesa" aria-label="Páginas do PDF">
    {#if aviso}<p class="aviso">{aviso}</p>{/if}
    {#if analise.naoVerificadas.length}
      <p class="aviso" role="alert">
        {analise.naoVerificadas.length === 1 ? 'A página' : 'As páginas'}
        {analise.naoVerificadas.map((i) => i + 1).join(', ')}
        não {analise.naoVerificadas.length === 1 ? 'tem' : 'têm'} texto legível e <strong>não foram verificadas</strong>.
        O conteúdo delas vai para o PDF final como está.
      </p>
    {/if}
    {#if analise.parciais.length}
      <p class="aviso" role="alert">
        {analise.parciais.length === 1 ? 'A página' : 'As páginas'}
        {analise.parciais.map((i) => i + 1).join(', ')}
        {analise.parciais.length === 1 ? 'tem' : 'têm'} trechos que não deu para ler (fonte sem mapeamento de texto).
        Esses trechos <strong>não foram verificados</strong>; confira na imagem ou use o modo paranoico.
      </p>
    {/if}
    <div class="paginas">
      {#each analise.paginas as pagina (pagina.indice)}
        <PaginaVisual
          {cliente}
          {pagina}
          sensivel={destaques.sensivel.get(pagina.indice) ?? []}
          pendente={destaques.pendente.get(pagina.indice) ?? []}
          foco={foco && focados.has(pagina.indice) ? { chave: foco, retangulos: focados.get(pagina.indice)! } : null}
          indices={indices.get(pagina.indice) ?? SEM_INDICES}
          texto={analise.texto}
          decisoes={analise.decisoes}
          {versao}
          onMudou={mudou}
        />
      {/each}
    </div>
  </section>

  <aside class="lado direita" class:aberta={direitaAberta} aria-label="Já decididos e resultado">
    {#if direitaAberta}
      <div class="painel-rolagem">
        <button class="recolher" aria-label="Recolher já decididos" title="Recolher" aria-expanded="true" onclick={() => (direitaAberta = false)}>
          <PanelRightClose size={16} aria-hidden="true" />
        </button>
        <div class="acordeao" class:aberto={decididosAbertos}>
          <button class="cabeca-acordeao" aria-expanded={decididosAbertos} aria-controls="lista-decididos" onclick={() => (decididosAbertos = !decididosAbertos)}>
            <span>Já decididos</span>
            <span class="contagem">{totalDecididos}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {#if decididosAbertos}
            <div class="corpo-acordeao" id="lista-decididos">
              <ListaAchados decisoes={analise.decisoes} texto={analise.texto} {versao} onMudou={mudou} onFoco={focar} parte="decididos" />
            </div>
          {/if}
        </div>
        <Saida {analise} {motivoRaster} {cliente} {arquivo} {versao} />
      </div>
    {:else}
      <button class="trilho-lado" aria-label="Mostrar já decididos" title="Mostrar já decididos e resultado" aria-expanded="false" onclick={() => (direitaAberta = true)}>
        <PanelRightOpen size={18} aria-hidden="true" />
        <span class="rotulo-lado">Já decididos</span>
        <span class="contagem">{totalDecididos}</span>
      </button>
    {/if}
  </aside>
</div>
