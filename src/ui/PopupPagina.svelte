<script lang="ts">
  import type { Decisao } from '../decisoes'
  import type { ConteudoPopup } from './popup'
  import { ROTULOS } from './rotulos'
  import { Eye, EyeOff, Highlighter } from '@lucide/svelte'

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

  // Abre onde o mouse soltou, mas desliza para a esquerda para não ser espremido pela borda da folha.
  let elemento: HTMLElement
  let esquerda = $state(0)
  $effect(() => {
    void conteudo
    const pai = elemento.offsetParent as HTMLElement | null
    if (pai) esquerda = Math.max(8, Math.min(x, pai.clientWidth - elemento.offsetWidth - 8))
  })

  const titulo = $derived(conteudo.tipo === 'selecao' ? 'Trecho selecionado' : ROTULOS[conteudo.achado.tipo])
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFechar()} />

<div
  class="popup {conteudo.tipo}"
  role="dialog"
  aria-label={titulo}
  tabindex="-1"
  bind:this={elemento}
  style="left:{esquerda}px;top:{y}px"
  onmousedown={(e) => e.stopPropagation()}
  onmouseenter={onEntrar}
  onmouseleave={onSair}
>
  {#if conteudo.tipo === 'selecao'}
    <p class="titulo">“{conteudo.texto}”</p>
    <div class="botoes">
      <!-- Marcar todas é o padrão: o mesmo dado costuma se repetir no documento. Enter confirma. -->
      <button class="primario" onclick={onMarcarTodas} {@attach (b) => b.focus({ preventScroll: true })}><Highlighter size={15} aria-hidden="true" />Marcar todas as ocorrências</button>
      <button onclick={onMarcarTrecho}>Só este trecho</button>
    </div>
  {:else}
    <p class="titulo"><span class="tipo">{titulo}</span> <strong>{conteudo.achado.valor.replace(/\s+/g, ' ')}</strong></p>
    <div class="botoes">
      <button aria-pressed={conteudo.decisao === 'sensivel'} onclick={() => onDecidir('sensivel')}><EyeOff size={15} aria-hidden="true" />Sensível</button>
      <button aria-pressed={conteudo.decisao === 'nao_sensivel'} onclick={() => onDecidir('nao_sensivel')}><Eye size={15} aria-hidden="true" />Não sensível</button>
    </div>
  {/if}
</div>
