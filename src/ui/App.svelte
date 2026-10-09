<script lang="ts">
  import { analisar, type Analise } from '../analise'
  import { ClientePdf } from '../pdf/cliente'
  import Revisao from './Revisao.svelte'
  import Senha from './Senha.svelte'
  import Upload from './Upload.svelte'

  type Etapa =
    | { nome: 'inicio'; erro?: string }
    | { nome: 'processando' }
    | { nome: 'senha'; dados: Uint8Array; errada: boolean }
    | { nome: 'revisao'; analise: Analise; motivoRaster: string | null }

  const AVISO_TAMANHO = 100 * 1024 * 1024
  const AVISO_PAGINAS = 500

  const cliente = new ClientePdf()
  let motor = $state<'carregando' | 'pronto' | 'falhou'>('carregando')
  let etapa = $state<Etapa>({ nome: 'inicio' })
  let arquivo = $state('')
  let aviso = $state('')

  cliente.pronto.then(
    () => {
      motor = 'pronto'
      document.documentElement.dataset.motor = 'pronto'
    },
    () => (motor = 'falhou'),
  )

  async function receber(f: File) {
    arquivo = f.name
    aviso = f.size > AVISO_TAMANHO ? 'Arquivo grande: a análise pode demorar.' : ''
    await abrir(new Uint8Array(await f.arrayBuffer()))
  }

  async function abrir(dados: Uint8Array, senha?: string) {
    etapa = { nome: 'processando' }
    try {
      // slice(): o worker pode precisar dos bytes de novo se a senha estiver errada.
      const r = await cliente.pedir({ tipo: 'abrir', dados: dados.slice(), senha })
      if (!r.ok) {
        if (r.falha === 'corrompido') etapa = { nome: 'inicio', erro: 'Não foi possível abrir: o arquivo não é um PDF válido.' }
        else etapa = { nome: 'senha', dados, errada: r.falha === 'senha_errada' }
        return
      }
      if (r.paginas > AVISO_PAGINAS) aviso = `PDF com ${r.paginas} páginas: a análise pode demorar.`
      const resultado = analisar(await cliente.pedir({ tipo: 'extrair' }))
      if (resultado === 'escaneado') {
        etapa = {
          nome: 'inicio',
          erro: 'Este PDF é escaneado (só imagem, sem texto). PDFs escaneados ainda não são suportados.',
        }
        return
      }
      etapa = { nome: 'revisao', analise: resultado, motivoRaster: r.motivoRaster }
    } catch (e) {
      etapa = { nome: 'inicio', erro: `Erro ao processar o PDF: ${e instanceof Error ? e.message : e}` }
    }
  }
</script>

<header>
  <h1>Limpa PDF</h1>
  <p>Remove CPF, nomes, telefones e outros dados pessoais de PDFs. <strong>O arquivo nunca sai do seu computador.</strong></p>
</header>

<main>
  {#if motor === 'falhou'}
    <p class="erro" role="alert">Seu navegador não conseguiu carregar o motor de PDF. Use uma versão recente do Chrome, Firefox, Edge ou Safari.</p>
  {:else if etapa.nome === 'inicio'}
    <Upload erro={etapa.erro} carregando={motor === 'carregando'} onArquivo={receber} />
  {:else if etapa.nome === 'processando'}
    <p class="status" role="status">Analisando {arquivo}…</p>
  {:else if etapa.nome === 'senha'}
    {@const dados = etapa.dados}
    <Senha {arquivo} errada={etapa.errada} onSenha={(s) => abrir(dados, s)} onCancelar={() => (etapa = { nome: 'inicio' })} />
  {:else}
    {#if aviso}<p class="aviso">{aviso}</p>{/if}
    <Revisao analise={etapa.analise} motivoRaster={etapa.motivoRaster} {cliente} {arquivo} onRecomecar={() => (etapa = { nome: 'inicio' })} />
  {/if}
</main>

<footer>
  Processamento 100% local, sem IA e sem servidor. <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</a>
</footer>
