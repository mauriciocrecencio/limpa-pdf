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

{#if motor !== 'falhou' && etapa.nome === 'revisao'}
  <header class="barra">
    <h1 class="marca">Limpa PDF</h1>
    <span class="nome-arquivo"><span class="rotulo-revisando">Revisando</span> <strong>{arquivo}</strong></span>
    <button onclick={() => (etapa = { nome: 'inicio' })}>Outro arquivo</button>
  </header>
  <main>
    <Revisao analise={etapa.analise} motivoRaster={etapa.motivoRaster} {cliente} {arquivo} {aviso} />
  </main>
{:else}
  <div class="inicio">
    <header><h1 class="marca">Limpa PDF</h1></header>
    <main>
      {#if motor === 'falhou'}
        <p class="erro" role="alert">Seu navegador não conseguiu carregar o motor de PDF. Use uma versão recente do Chrome, Firefox, Edge ou Safari.</p>
      {:else if etapa.nome === 'processando'}
        <p class="status-processando" role="status">Analisando {arquivo}…</p>
      {:else if etapa.nome === 'senha'}
        {@const dados = etapa.dados}
        <Senha {arquivo} errada={etapa.errada} onSenha={(s) => abrir(dados, s)} onCancelar={() => (etapa = { nome: 'inicio' })} />
      {:else if etapa.nome === 'inicio'}
        <div class="abertura">
          <div>
            <h2>Tire seus dados pessoais do PDF antes de enviar.</h2>
            <p class="lide">CPF, nomes, telefones, e-mails e contas bancárias viram tarja preta de verdade, não um retângulo por cima do texto.</p>
            <Upload erro={etapa.erro} carregando={motor === 'carregando'} onArquivo={receber} />
            <ul class="garantias">
              <li><strong>O arquivo não sai do seu computador.</strong> Tudo roda no navegador; nada é enviado para servidor nenhum.</li>
              <li><strong>Você decide o que sai.</strong> O que for certeiro já vem marcado; o que for dúvida fica em amarelo esperando você.</li>
              <li><strong>O PDF final é conferido.</strong> Depois de limpar, o arquivo é lido de novo para garantir que nada marcado sobrou.</li>
            </ul>
          </div>
          <div class="vitrine" aria-hidden="true"><div class="folha-exemplo">
            <p class="t">Contrato de locação</p>
            <p>Locatária: <span class="dado">Maria A. Souza</span></p>
            <p>CPF: <span class="dado">123.456.789-09</span></p>
            <p>Telefone: <span class="dado">(21) 99876-5432</span></p>
            <div class="linha-vazia"></div>
            <div class="linha-vazia"></div>
            <div class="linha-vazia curta"></div>
            <p>Pagamento via PIX: <span class="dado">maria@exemplo.com</span></p>
            <div class="linha-vazia"></div>
            <div class="linha-vazia curta"></div>
          </div></div>
        </div>
        <p class="tipos">
          <strong>O que ele procura:</strong> CPF, CNPJ, RG, CNH, PIS/PASEP, título de eleitor, telefone, e-mail, CEP, cartão,
          chave PIX, conta bancária, datas, nomes, endereço IP e coordenadas. Também dá para marcar qualquer outro trecho à mão.
        </p>
      {/if}
    </main>
    <footer class="rodape">
      Sem IA e sem servidor: a detecção usa regras e dígitos verificadores. Código aberto sob
      <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</a>.
    </footer>
  </div>
{/if}
