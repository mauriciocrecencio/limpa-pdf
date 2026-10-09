<script lang="ts">
  import type { Analise } from '../analise'
  import type { ClientePdf } from '../pdf/cliente'
  import { retangulosDe } from '../saida/retangulos'
  import { gerarTextoLimpo } from '../saida/texto'
  import { baixar, nomeSaida } from './baixar'

  let { analise, cliente, arquivo, versao }: { analise: Analise; cliente: ClientePdf; arquivo: string; versao: number } =
    $props()

  type Estado =
    | { tipo: 'ocioso' }
    | { tipo: 'gerando' }
    | { tipo: 'ok' }
    | { tipo: 'residuos'; valores: string[]; pdf: Uint8Array }
    | { tipo: 'erro'; mensagem: string }

  let paranoico = $state(false)
  let estado = $state<Estado>({ tipo: 'ocioso' })
  let copiado = $state(false)

  const pendentes = $derived.by(() => {
    void versao
    return analise.decisoes.pendentes()
  })
  const textoLimpo = $derived.by(() => {
    void versao
    return gerarTextoLimpo(analise.texto, analise.decisoes.sensiveis())
  })

  // Qualquer decisão nova invalida o resultado anterior.
  $effect(() => {
    void versao
    void paranoico
    estado = { tipo: 'ocioso' }
    copiado = false
  })

  async function gerarPdf() {
    estado = { tipo: 'gerando' }
    try {
      const d = analise.decisoes
      const retangulos = retangulosDe(d.sensiveis(), analise.mapa, analise.paginas)
      const { pdf, residuos } = await cliente.pedir({
        tipo: 'redigir',
        retangulos: [...retangulos],
        paranoico,
        valores: d.valoresParaVerificar(),
      })
      if (residuos.length) {
        estado = { tipo: 'residuos', valores: residuos, pdf }
        return
      }
      baixar(pdf, nomeSaida(arquivo, 'pdf'), 'application/pdf')
      estado = { tipo: 'ok' }
    } catch (e) {
      estado = { tipo: 'erro', mensagem: e instanceof Error ? e.message : String(e) }
    }
  }

  async function copiar() {
    await navigator.clipboard.writeText(textoLimpo)
    copiado = true
  }
</script>

<section class="saida" aria-labelledby="titulo-saida">
  <h2 id="titulo-saida">Resultado</h2>
  {#if pendentes > 0}
    <p class="aviso" role="status">Decida {pendentes} {pendentes === 1 ? 'item pendente' : 'itens pendentes'} para liberar os downloads.</p>
  {/if}

  <div class="botoes">
    <button disabled={pendentes > 0} onclick={() => baixar(textoLimpo, nomeSaida(arquivo, 'txt'), 'text/plain;charset=utf-8')}>
      Baixar texto
    </button>
    <button disabled={pendentes > 0} onclick={copiar}>{copiado ? 'Copiado!' : 'Copiar texto'}</button>
  </div>

  <div class="botoes">
    <button disabled={pendentes > 0 || estado.tipo === 'gerando'} onclick={gerarPdf}>
      {estado.tipo === 'gerando' ? 'Gerando…' : 'Baixar PDF limpo'}
    </button>
    <label title="Cada página vira imagem: nenhum texto sobra, mas o arquivo fica maior e o texto deixa de ser selecionável.">
      <input type="checkbox" bind:checked={paranoico} /> Modo paranoico
    </label>
  </div>

  {#if estado.tipo === 'ok'}
    <p class="ok" role="status">PDF verificado: nenhum dado marcado sobrou no arquivo.</p>
  {:else if estado.tipo === 'residuos'}
    {@const pdf = estado.pdf}
    <div class="erro" role="alert">
      <p>Atenção: depois da remoção, ainda encontramos no PDF: {estado.valores.join(', ')}.</p>
      <button onclick={() => baixar(pdf, nomeSaida(arquivo, 'pdf', 'nao-verificado'), 'application/pdf')}>
        Baixar mesmo assim (não verificado)
      </button>
    </div>
  {:else if estado.tipo === 'erro'}
    <p class="erro" role="alert">Erro ao gerar o PDF: {estado.mensagem}</p>
  {/if}

  <details>
    <summary>Ver texto extraído</summary>
    <pre class="previa">{textoLimpo}</pre>
  </details>
</section>
