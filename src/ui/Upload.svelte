<script lang="ts">
  import { FileUp } from '@lucide/svelte'
  let { erro, carregando, onArquivo }: { erro?: string; carregando: boolean; onArquivo: (f: File) => void } = $props()
  let arrastando = $state(false)

  function soltar(e: DragEvent) {
    e.preventDefault()
    arrastando = false
    const f = e.dataTransfer?.files[0]
    if (f) onArquivo(f)
  }
</script>

<label
  class="upload"
  class:arrastando
  class:carregando
  ondragover={(e) => {
    e.preventDefault()
    arrastando = true
  }}
  ondragleave={() => (arrastando = false)}
  ondrop={soltar}
>
  <span class="icone"><FileUp size={20} aria-hidden="true" /></span>
  <span class="textos">
    <span class="titulo-upload">Arraste o PDF para cá</span>
    <span class="dica">{carregando ? 'Preparando o leitor de PDF…' : 'O arquivo é lido aqui mesmo, no navegador.'}</span>
  </span>
  <span class="acao">Escolher PDF</span>
  <input
    type="file"
    accept="application/pdf,.pdf"
    disabled={carregando}
    onchange={(e) => {
      const f = e.currentTarget.files?.[0]
      if (f) onArquivo(f)
      e.currentTarget.value = ''
    }}
  />
</label>
{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
