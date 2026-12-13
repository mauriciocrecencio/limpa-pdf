<script lang="ts">
  import type { Decisoes, Grupo } from '../decisoes'
  import type { Achado } from '../tipos'
  import { ROTULOS } from './rotulos'
  import { ICONES } from './icones'
  import { CircleCheck, Eye, EyeOff, Highlighter } from '@lucide/svelte'
  import { trecho } from './trecho'

  let {
    decisoes,
    texto,
    versao,
    onMudou,
    parte,
    onFoco,
  }: {
    decisoes: Decisoes
    texto: string
    versao: number
    onMudou: () => void
    /** Qual metade mostrar: o que espera decisão (coluna esquerda) ou o que já foi decidido (direita). */
    parte: 'pendentes' | 'decididos'
    /** Item sob o mouse (ou com foco): a página destaca onde ele está. */
    onFoco?: (chave: string | null) => void
  } = $props()

  const grupos = $derived.by(() => {
    void versao
    return decisoes.grupos()
  })
  const pendentes = $derived(grupos.filter((g) => decisoes.decisaoDoGrupo(g.chave) === 'pendente'))
  const decididos = $derived(grupos.filter((g) => decisoes.decisaoDoGrupo(g.chave) !== 'pendente'))

  let termo = $state('')
  let resultadoTermo = $state('')

  function marcarTermo(e: SubmitEvent) {
    e.preventDefault()
    const n = decisoes.adicionarTermo(termo)
    resultadoTermo = n ? `${n} ocorrência(s) marcada(s).` : 'Nenhuma ocorrência nova encontrada.'
    termo = ''
    onMudou()
  }

  const agir = (f: () => void) => () => {
    f()
    onMudou()
  }
  // Recebem `versao` só para que o Svelte refaça a leitura quando algo mudar.
  const decisaoDe = (g: Grupo, _versao: number) => decisoes.decisaoDoGrupo(g.chave)
  const removida = (o: Achado, _versao: number) => decisoes.decisaoDaOcorrencia(o) === 'sensivel'
</script>

{#snippet item(g: Grupo, v: number)}
  {@const d = decisaoDe(g, v)}
  {@const t = trecho(texto, g.ocorrencias[0])}
  {@const Icone = ICONES[g.tipo]}
  <li
    class="grupo {d}"
    data-valor={g.ocorrencias[0].valor}
    onmouseenter={() => onFoco?.(g.chave)}
    onmouseleave={() => onFoco?.(null)}
    onfocusin={() => onFoco?.(g.chave)}
    onfocusout={() => onFoco?.(null)}
  >
    <div class="cabeca">
      <span class="tipo"><Icone size={14} aria-hidden="true" />{ROTULOS[g.tipo]}</span>
      <strong>{t.valor}</strong>
      {#if g.ocorrencias.length > 1}<span class="qtd">{g.ocorrencias.length}×</span>{/if}
    </div>
    <p class="motivo">{g.motivo}</p>
    <div class="botoes">
      <div class="decisao" role="group" aria-label="Decisão" data-escolha={d}>
        <button aria-pressed={d === 'sensivel'} onclick={agir(() => decisoes.decidirGrupo(g.chave, 'sensivel'))}><EyeOff size={15} aria-hidden="true" />Sensível</button>
        <button class="manter" aria-pressed={d === 'nao_sensivel'} onclick={agir(() => decisoes.decidirGrupo(g.chave, 'nao_sensivel'))}>
          <Eye size={15} aria-hidden="true" />Não sensível
        </button>
      </div>
    </div>
    {#if g.ocorrencias.length > 1 && d !== 'pendente'}
      <details>
        <summary>Decidir ocorrência por ocorrência</summary>
        <ul>
          {#each g.ocorrencias as o (o.inicio)}
            {@const to = trecho(texto, o)}
            <li>
              <label>
                <input
                  type="checkbox"
                  checked={removida(o, v)}
                  onchange={(e) => {
                    decisoes.decidirOcorrencia(o, e.currentTarget.checked ? 'sensivel' : 'nao_sensivel')
                    onMudou()
                  }}
                />
                {to.antes}<mark>{to.valor}</mark>{to.depois}
              </label>
            </li>
          {/each}
        </ul>
      </details>
    {/if}
  </li>
{/snippet}

{#if parte === 'pendentes'}
<div class="progresso" class:completo={!pendentes.length}>
  <p>
    {#if pendentes.length}
      <span class="pulso" aria-hidden="true"></span><strong>{pendentes.length}</strong> {pendentes.length === 1 ? 'item espera' : 'itens esperam'} sua decisão
    {:else}
      <CircleCheck size={18} aria-hidden="true" /><strong>Tudo decidido.</strong> Confira as tarjas nas páginas e baixe o resultado.
    {/if}
  </p>
  <div class="trilho" aria-hidden="true">
    <div class="feito" style="transform:scaleX({grupos.length ? decididos.length / grupos.length : 1})"></div>
  </div>
</div>

{#if pendentes.length}
  <section class="secao-achados" aria-labelledby="titulo-pendentes">
    <h2 id="titulo-pendentes" class="so-leitor">Precisam da sua decisão ({pendentes.length})</h2>
    <ul class="grupos">
      {#each pendentes as g (g.chave)}{@render item(g, versao)}{/each}
    </ul>
  </section>
{/if}

{:else}
<section class="secao-achados" aria-labelledby="titulo-decididos">
  <h2 id="titulo-decididos" class="so-leitor">Já decididos ({decididos.length})</h2>
  <ul class="grupos">
    {#each decididos as g (g.chave)}{@render item(g, versao)}{/each}
  </ul>
  {#if !decididos.length}<p class="vazio">O que você decidir aparece aqui.</p>{/if}
</section>

<form class="termo" onsubmit={marcarTermo}>
  <label for="termo">Marcar outro texto como sensível</label>
  <div class="linha-termo">
    <input id="termo" bind:value={termo} placeholder="ex.: nome da empresa" />
    <button type="submit" disabled={!termo.trim()}><Highlighter size={16} aria-hidden="true" />Marcar</button>
  </div>
  {#if resultadoTermo}<p role="status">{resultadoTermo}</p>{:else}<p>Também dá para selecionar o texto direto na página.</p>{/if}
</form>
{/if}
