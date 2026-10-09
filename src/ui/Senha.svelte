<script lang="ts">
  let {
    arquivo,
    errada,
    onSenha,
    onCancelar,
  }: { arquivo: string; errada: boolean; onSenha: (s: string) => void; onCancelar: () => void } = $props()
  let senha = $state('')
</script>

<form
  class="senha"
  onsubmit={(e) => {
    e.preventDefault()
    onSenha(senha)
  }}
>
  <label>
    {arquivo} está protegido. Senha:
    <!-- svelte-ignore a11y_autofocus -->
    <input type="password" bind:value={senha} autofocus />
  </label>
  {#if errada}<p class="erro" role="alert">Senha incorreta.</p>{/if}
  <button type="submit">Abrir</button>
  <button type="button" onclick={onCancelar}>Cancelar</button>
</form>
