<script lang="ts">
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
  ondragover={(e) => {
    e.preventDefault()
    arrastando = true
  }}
  ondragleave={() => (arrastando = false)}
  ondrop={soltar}
>
  <span>{carregando ? 'Carregando o motor de PDF…' : 'Arraste um PDF aqui ou clique para escolher'}</span>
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
