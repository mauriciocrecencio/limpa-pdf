<script lang="ts">
  import { analisar, type Analise } from '../analise'
  import { ClientePdf } from '../pdf/cliente'
  import Revisao from './Revisao.svelte'
  import Senha from './Senha.svelte'
  import Upload from './Upload.svelte'
  import { ArrowLeft, Check, FileText, Laptop, LockKeyhole, MousePointerClick, ScanSearch } from '@lucide/svelte'
  import { ICONES } from './icones'
  import type { TipoDado } from '../tipos'
  import demo from '../assets/demo.webp'
  import demoParado from '../assets/demo-final.png'

  type Etapa =
    | { nome: 'inicio'; erro?: string }
    | { nome: 'processando' }
    | { nome: 'senha'; dados: Uint8Array; errada: boolean }
    | { nome: 'revisao'; analise: Analise; motivoRaster: string | null }

  const PROCURADOS: [TipoDado, string][] = [
    ['CPF', 'CPF'],
    ['CNPJ', 'CNPJ'],
    ['RG', 'RG'],
    ['CNH', 'CNH'],
    ['PIS', 'PIS/PASEP'],
    ['TITULO_ELEITOR', 'Título de eleitor'],
    ['NOME', 'Nomes'],
    ['TELEFONE', 'Telefone'],
    ['EMAIL', 'E-mail'],
    ['CEP', 'CEP'],
    ['CARTAO', 'Cartão'],
    ['PIX', 'Chave PIX'],
    ['CONTA_BANCARIA', 'Conta bancária'],
    ['DATA_NASCIMENTO', 'Datas'],
    ['IP', 'Endereço IP'],
    ['COORDENADA', 'Coordenadas'],
  ]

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
    <span class="nome-arquivo"><FileText size={16} aria-hidden="true" /><span class="rotulo-revisando">Revisando</span> <strong>{arquivo}</strong></span>
    <button onclick={() => (etapa = { nome: 'inicio' })}><ArrowLeft size={16} aria-hidden="true" />Outro arquivo</button>
  </header>
  <main>
    <Revisao analise={etapa.analise} motivoRaster={etapa.motivoRaster} {cliente} {arquivo} {aviso} />
  </main>
{:else}
  <div class="inicio">
    <header class="topo">
      <h1 class="marca">Limpa PDF</h1>
      <span class="local"><LockKeyhole size={15} aria-hidden="true" />Roda só no seu navegador</span>
    </header>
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
          <div class="chamada">
            <p class="sobretitulo">Redação de PDF no navegador</p>
            <h2>Tire seus <span class="tarjado">dados pessoais</span> do PDF antes de enviar.</h2>
            <p class="lide">CPF, nomes, telefones, e-mails e contas bancárias viram tarja preta de verdade, não um retângulo por cima do texto.</p>
            <Upload erro={etapa.erro} carregando={motor === 'carregando'} onArquivo={receber} />
            <ul class="selos">
              <li><Check size={16} aria-hidden="true" />Sem envio</li>
              <li><Check size={16} aria-hidden="true" />Sem cadastro</li>
              <li><Check size={16} aria-hidden="true" />Código aberto</li>
            </ul>
          </div>
        </div>
        <figure class="vitrine">
          <div class="janela" aria-hidden="true"><span></span><span></span><span></span><strong>contrato.pdf</strong></div>
          <picture>
            <source srcset={demoParado} media="(prefers-reduced-motion: reduce)" />
            <img
              src={demo}
              width="860"
              height="456"
              alt="Demonstração: num contrato, o nome de uma empresa é selecionado e as três ocorrências dele viram tarja preta; depois o nome da responsável, o CPF e o e-mail também."
            />
          </picture>
          <figcaption>Selecione um trecho e todas as ocorrências dele viram tarja.</figcaption>
        </figure>
        <section class="garantias" aria-label="Como funciona">
          <ol>
            <li>
              <span class="icone"><Laptop size={20} aria-hidden="true" /></span>
              <h3>O arquivo não sai do seu computador.</h3>
              <p>Tudo roda no navegador; nada é enviado para servidor nenhum.</p>
            </li>
            <li>
              <span class="icone"><MousePointerClick size={20} aria-hidden="true" /></span>
              <h3>Você decide o que sai.</h3>
              <p>O que for certeiro já vem marcado; o que for dúvida fica em amarelo esperando você.</p>
            </li>
            <li>
              <span class="icone"><ScanSearch size={20} aria-hidden="true" /></span>
              <h3>O PDF final é conferido.</h3>
              <p>Depois de limpar, o arquivo é lido de novo para garantir que nada marcado sobrou.</p>
            </li>
          </ol>
        </section>
        <section class="tipos" aria-labelledby="titulo-tipos">
          <div>
            <h2 id="titulo-tipos">O que ele procura</h2>
            <p>E qualquer outro trecho que você marcar à mão.</p>
          </div>
          <ul>
            {#each PROCURADOS as [tipo, rotulo] (tipo)}
              {@const Icone = ICONES[tipo]}
              <li><Icone size={16} aria-hidden="true" />{rotulo}</li>
            {/each}
          </ul>
        </section>
      {/if}
    </main>
    <footer class="rodape">
      Sem IA e sem servidor: a detecção usa regras e dígitos verificadores. Código aberto sob
      <a href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</a>.
    </footer>
  </div>
{/if}
