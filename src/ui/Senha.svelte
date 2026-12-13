<script lang="ts">
  import { Lock } from '@lucide/svelte'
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
  <span class="icone"><Lock size={22} aria-hidden="true" /></span>
  <label>
    Senha do PDF
    <span class="arquivo">{arquivo} está protegido por senha.</span>
    <!-- svelte-ignore a11y_autofocus -->
    <input type="password" bind:value={senha} autofocus />
  </label>
  {#if errada}<p class="erro" role="alert">Senha incorreta.</p>{/if}
  <div class="botoes">
    <button class="primario" type="submit">Abrir</button>
    <button type="button" onclick={onCancelar}>Cancelar</button>
  </div>
</form>
