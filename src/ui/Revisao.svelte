<script lang="ts">
  import type { Analise } from '../analise'
  import type { ClientePdf } from '../pdf/cliente'
  import { retangulosDe } from '../saida/retangulos'
  import { indicesPorPagina } from '../texto/indice'
  import ListaAchados from './ListaAchados.svelte'
  import PaginaVisual from './PaginaVisual.svelte'
  import Saida from './Saida.svelte'

  let {
    analise,
    motivoRaster,
    cliente,
    arquivo,
    onRecomecar,
  }: { analise: Analise; motivoRaster: string | null; cliente: ClientePdf; arquivo: string; onRecomecar: () => void } =
    $props()

  // Decisoes é uma classe mutável; `versao` avisa o Svelte que algo mudou.
  let versao = $state(0)
  const mudou = () => versao++

  const indices = $derived(indicesPorPagina(analise.mapa))
  const SEM_INDICES = new Map<number, number>()

  const destaques = $derived.by(() => {
    void versao
    const d = analise.decisoes
    const todas = d.grupos().flatMap((g) => g.ocorrencias)
    const com = (decisao: string) => todas.filter((o) => d.decisaoDaOcorrencia(o) === decisao)
    return {
      sensivel: retangulosDe(com('sensivel'), analise.mapa, analise.paginas),
      pendente: retangulosDe(com('pendente'), analise.mapa, analise.paginas),
    }
  })
</script>

<div class="revisao">
  <section class="paginas" aria-label="Páginas do PDF">
    {#each analise.paginas as pagina (pagina.indice)}
      <PaginaVisual
        {cliente}
        {pagina}
        sensivel={destaques.sensivel.get(pagina.indice) ?? []}
        pendente={destaques.pendente.get(pagina.indice) ?? []}
        indices={indices.get(pagina.indice) ?? SEM_INDICES}
        texto={analise.texto}
        decisoes={analise.decisoes}
        {versao}
        onMudou={mudou}
      />
    {/each}
  </section>

  <aside class="painel">
    <button class="recomecar" onclick={onRecomecar}>Outro arquivo</button>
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
    <Saida {analise} {motivoRaster} {cliente} {arquivo} {versao} />
    <ListaAchados decisoes={analise.decisoes} texto={analise.texto} {versao} onMudou={mudou} />
  </aside>
</div>
