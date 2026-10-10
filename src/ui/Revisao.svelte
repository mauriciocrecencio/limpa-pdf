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
    aviso,
  }: { analise: Analise; motivoRaster: string | null; cliente: ClientePdf; arquivo: string; aviso: string } = $props()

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
  <section class="mesa" aria-label="Páginas do PDF">
    {#if aviso}<p class="aviso">{aviso}</p>{/if}
    <div class="paginas">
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
    </div>
  </section>

  <aside class="painel">
    <div class="painel-rolagem">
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
      <ListaAchados decisoes={analise.decisoes} texto={analise.texto} {versao} onMudou={mudou} />
    </div>
    <Saida {analise} {motivoRaster} {cliente} {arquivo} {versao} />
  </aside>
</div>
