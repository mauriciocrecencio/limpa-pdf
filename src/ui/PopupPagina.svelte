<script lang="ts">
  import type { Decisao } from '../decisoes'
  import type { ConteudoPopup } from './popup'
  import { ROTULOS } from './rotulos'

  let {
    conteudo,
    x,
    y,
    onMarcarTrecho,
    onMarcarTodas,
    onDecidir,
    onFechar,
    onEntrar,
    onSair,
  }: {
    conteudo: ConteudoPopup
    x: number
    y: number
    onMarcarTrecho: () => void
    onMarcarTodas: () => void
    onDecidir: (d: Exclude<Decisao, 'pendente'>) => void
    onFechar: () => void
    onEntrar: () => void
    onSair: () => void
  } = $props()

  const titulo = $derived(conteudo.tipo === 'selecao' ? 'Trecho selecionado' : ROTULOS[conteudo.achado.tipo])
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFechar()} />

<div
  class="popup"
  role="dialog"
  aria-label={titulo}
  tabindex="-1"
  style="left:{x}px;top:{y}px"
  onmousedown={(e) => e.stopPropagation()}
  onmouseenter={onEntrar}
  onmouseleave={onSair}
>
  {#if conteudo.tipo === 'selecao'}
    <p class="titulo">“{conteudo.texto}”</p>
    <div class="botoes">
      <!-- Marcar todas é o padrão: o mesmo dado costuma se repetir no documento. Enter confirma. -->
      <button class="primario" onclick={onMarcarTodas} {@attach (b) => b.focus({ preventScroll: true })}>Marcar todas as ocorrências</button>
      <button onclick={onMarcarTrecho}>Só este trecho</button>
    </div>
  {:else}
    <p class="titulo"><span class="tipo">{titulo}</span> <strong>{conteudo.achado.valor.replace(/\s+/g, ' ')}</strong></p>
    <div class="botoes">
      <button aria-pressed={conteudo.decisao === 'sensivel'} onclick={() => onDecidir('sensivel')}>Sensível</button>
      <button aria-pressed={conteudo.decisao === 'nao_sensivel'} onclick={() => onDecidir('nao_sensivel')}>Não sensível</button>
    </div>
  {/if}
</div>
