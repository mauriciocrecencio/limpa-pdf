<script lang="ts">
  import type { Analise } from '../analise'
  import type { ClientePdf } from '../pdf/cliente'
  import { quadsDe } from '../saida/retangulos'
  import { gerarTextoLimpo } from '../saida/texto'
  import { baixar, nomeSaida } from './baixar'
  import { Check, CircleCheck, Copy, Download, FileText, TriangleAlert } from '@lucide/svelte'

  let {
    analise,
    motivoRaster,
    cliente,
    arquivo,
    versao,
  }: { analise: Analise; motivoRaster: string | null; cliente: ClientePdf; arquivo: string; versao: number } = $props()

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
    const versaoNoInicio = versao
    try {
      const d = analise.decisoes
      const areas = quadsDe(d.sensiveis(), analise.mapa, analise.paginas)
      const { pdf, residuos } = await cliente.pedir({
        tipo: 'redigir',
        areas: [...areas],
        paranoico: paranoico || motivoRaster !== null,
        valores: d.valoresParaVerificar(),
      })
      // Decisão mudou enquanto o worker trabalhava: esse PDF não reflete mais a tela.
      if (versao !== versaoNoInicio) {
        estado = { tipo: 'erro', mensagem: 'as decisões mudaram durante a geração; gere o PDF de novo' }
        return
      }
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

  <div class="principal">
    <button class="primario" disabled={pendentes > 0 || estado.tipo === 'gerando'} onclick={gerarPdf}>
      {#key estado.tipo === 'gerando'}<span class="troca"><Download size={18} aria-hidden="true" />{estado.tipo === 'gerando' ? 'Gerando…' : 'Baixar PDF limpo'}</span>{/key}
    </button>
  </div>
  <div class="secundarios">
    <button class="link" disabled={pendentes > 0} onclick={() => baixar(textoLimpo, nomeSaida(arquivo, 'txt'), 'text/plain;charset=utf-8')}>
      <FileText size={15} aria-hidden="true" />Baixar texto
    </button>
    <button class="link" disabled={pendentes > 0} onclick={copiar}>
      {#key copiado}<span class="troca">{#if copiado}<Check size={15} aria-hidden="true" />{:else}<Copy size={15} aria-hidden="true" />{/if}{copiado ? 'Copiado!' : 'Copiar texto'}</span>{/key}
    </button>
    <label title="Cada página vira imagem: nenhum texto sobra, mas o arquivo fica maior e o texto deixa de ser selecionável.">
      <input
        type="checkbox"
        checked={paranoico || motivoRaster !== null}
        disabled={motivoRaster !== null}
        onchange={(e) => (paranoico = e.currentTarget.checked)}
      /> Modo paranoico
    </label>
  </div>
  {#if motivoRaster}
    <p class="resultado aviso">O PDF limpo vai sair como imagem porque {motivoRaster}: assim nada escondido passa.</p>
  {/if}

  {#if estado.tipo === 'ok'}
    <p class="resultado ok" role="status"><CircleCheck size={18} aria-hidden="true" />PDF verificado: nenhum dado marcado sobrou no arquivo.</p>
  {:else if estado.tipo === 'residuos'}
    {@const pdf = estado.pdf}
    <div class="resultado erro" role="alert">
      <p><TriangleAlert size={16} aria-hidden="true" /> Atenção: depois da remoção, ainda encontramos no PDF: {estado.valores.join('; ')}.</p>
      <p>Tente gerar de novo com o <strong>modo paranoico</strong>, que transforma as páginas em imagem.</p>
      <button onclick={() => baixar(pdf, nomeSaida(arquivo, 'pdf', 'nao-verificado'), 'application/pdf')}>
        Baixar mesmo assim (não verificado)
      </button>
    </div>
  {:else if estado.tipo === 'erro'}
    <p class="resultado erro" role="alert">Erro ao gerar o PDF: {estado.mensagem}</p>
  {/if}

  <details>
    <summary>Ver texto extraído</summary>
    <pre class="previa">{textoLimpo}</pre>
  </details>
</section>
