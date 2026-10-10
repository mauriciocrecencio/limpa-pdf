<script lang="ts">
  import type { Decisoes, Grupo } from '../decisoes'
  import type { Achado, TipoDado } from '../tipos'
  import { ROTULOS } from './rotulos'
  import { trecho } from './trecho'

  let {
    decisoes,
    texto,
    versao,
    onMudou,
  }: { decisoes: Decisoes; texto: string; versao: number; onMudou: () => void } = $props()

  const grupos = $derived.by(() => {
    void versao
    return decisoes.grupos()
  })
  const pendentes = $derived(grupos.filter((g) => decisoes.decisaoDoGrupo(g.chave) === 'pendente'))
  const decididos = $derived(grupos.filter((g) => decisoes.decisaoDoGrupo(g.chave) !== 'pendente'))
  const tiposPendentes = $derived([...new Set(pendentes.map((g) => g.tipo))])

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
  const contar = (tipo: TipoDado) => pendentes.filter((g) => g.tipo === tipo).length
  // Recebem `versao` só para que o Svelte refaça a leitura quando algo mudar.
  const decisaoDe = (g: Grupo, _versao: number) => decisoes.decisaoDoGrupo(g.chave)
  const removida = (o: Achado, _versao: number) => decisoes.decisaoDaOcorrencia(o) === 'sensivel'
</script>

{#snippet item(g: Grupo, v: number)}
  {@const d = decisaoDe(g, v)}
  {@const t = trecho(texto, g.ocorrencias[0])}
  <li class="grupo {d}" data-valor={g.ocorrencias[0].valor}>
    <div class="cabeca">
      <span class="tipo">{ROTULOS[g.tipo]}</span>
      <strong>{t.valor}</strong>
      {#if g.ocorrencias.length > 1}<span class="qtd">{g.ocorrencias.length}×</span>{/if}
    </div>
    <p class="contexto">{t.antes}<mark>{t.valor}</mark>{t.depois}</p>
    <p class="motivo">{g.motivo}</p>
    <div class="botoes">
      <div class="decisao" role="group" aria-label="Decisão">
        <button aria-pressed={d === 'sensivel'} onclick={agir(() => decisoes.decidirGrupo(g.chave, 'sensivel'))}>Sensível</button>
        <button class="manter" aria-pressed={d === 'nao_sensivel'} onclick={agir(() => decisoes.decidirGrupo(g.chave, 'nao_sensivel'))}>
          Não sensível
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

<div class="progresso">
  <p>
    {#if pendentes.length}
      <strong>{pendentes.length}</strong> {pendentes.length === 1 ? 'item espera' : 'itens esperam'} sua decisão
    {:else}
      <strong>Tudo decidido.</strong> Confira as tarjas nas páginas e baixe o resultado.
    {/if}
  </p>
  <div class="trilho" aria-hidden="true">
    <div class="feito" style="width:{grupos.length ? (decididos.length / grupos.length) * 100 : 100}%"></div>
  </div>
</div>

{#if pendentes.length}
  <section class="secao-achados" aria-labelledby="titulo-pendentes">
    <h2 id="titulo-pendentes">Precisam da sua decisão ({pendentes.length})</h2>
    <div class="em-massa">
      {#each tiposPendentes as tipo (tipo)}
        <div>
          <span class="rotulo">{ROTULOS[tipo]} ({contar(tipo)}):</span>
          <button class="link" onclick={agir(() => decisoes.decidirTipo(tipo, 'sensivel'))}>todos sensíveis</button>
          <button class="link" onclick={agir(() => decisoes.decidirTipo(tipo, 'nao_sensivel'))}>nenhum</button>
        </div>
      {/each}
    </div>
    <ul class="grupos">
      {#each pendentes as g (g.chave)}{@render item(g, versao)}{/each}
    </ul>
  </section>
{/if}

<section class="secao-achados" aria-labelledby="titulo-decididos">
  <h2 id="titulo-decididos">Já decididos ({decididos.length})</h2>
  <ul class="grupos">
    {#each decididos as g (g.chave)}{@render item(g, versao)}{/each}
  </ul>
</section>

<form class="termo" onsubmit={marcarTermo}>
  <label for="termo">Marcar outro texto como sensível</label>
  <div class="linha-termo">
    <input id="termo" bind:value={termo} placeholder="ex.: nome da empresa" />
    <button type="submit" disabled={!termo.trim()}>Marcar</button>
  </div>
  {#if resultadoTermo}<p role="status">{resultadoTermo}</p>{:else}<p>Também dá para selecionar o texto direto na página.</p>{/if}
</form>
