// Gera src/detectores/dados/primeiros-nomes.json a partir do dataset
// "genero-nomes" do Brasil.io (Censo IBGE 2010). Roda só em desenvolvimento;
// o JSON gerado é commitado e o site nunca baixa nada em tempo de execução.
import { mkdirSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const URL_DATASET = 'https://data.brasil.io/dataset/genero-nomes/nomes.csv.gz'
const FREQUENCIA_MINIMA = 100

// Palavras comuns do português que também aparecem como nome no Censo.
// Ficam fora do dicionário para não gerar falso positivo em todo início de frase.
const PALAVRAS_COMUNS = new Set(`
A AO AOS AS ATE APOS COM COMO CONTRA DA DAS DE DO DOS E EM ENTRE NA NAS NO NOS O OS OU PARA PELA PELAS PELO PELOS POR SE SEM SOB SOBRE
ESTE ESTA ESSE ESSA AQUELE AQUELA ISTO ISSO TUDO NADA TODO TODA TODOS TODAS
SIM NAO MAIS MENOS MUITO POUCO BEM MAL JA AINDA SEMPRE NUNCA AQUI ALI LA ONDE QUANDO ENTAO ASSIM
SAO SANTO SANTA SANTOS DEUS JESUS CRISTO NOSSA SENHORA
ART ARTIGO PARAGRAFO INCISO LEI CODIGO CLAUSULA CONTRATO PARTE PARTES OBJETO VALOR PRAZO DATA
RUA AVENIDA PRACA BAIRRO CIDADE ESTADO PAIS BRASIL UNIAO REPUBLICA FEDERAL NACIONAL
JANEIRO FEVEREIRO MARCO ABRIL MAIO JUNHO JULHO AGOSTO SETEMBRO OUTUBRO NOVEMBRO DEZEMBRO
SEGUNDA TERCA QUARTA QUINTA SEXTA SABADO DOMINGO
TOTAL NOTA FISCAL PAGINA ANEXO CPF CNPJ RG CEP
JUIZ JUIZA DOUTOR DOUTORA PROMOTOR ADVOGADO ADVOGADA
`.split(/\s+/).filter(Boolean))

const resposta = await fetch(URL_DATASET)
if (!resposta.ok) throw new Error(`download falhou: ${resposta.status}`)
const csv = gunzipSync(Buffer.from(await resposta.arrayBuffer())).toString('utf8')

const linhas = csv.trim().split('\n')
const cabecalho = linhas[0].split(',')
const colNome = cabecalho.indexOf('first_name')
const colFreq = cabecalho.indexOf('frequency_total')

const nomes = new Set()
for (const linha of linhas.slice(1)) {
  const campos = linha.split(',')
  const nome = campos[colNome]
  const freq = Number(campos[colFreq])
  if (nome && freq >= FREQUENCIA_MINIMA && nome.length >= 3 && !PALAVRAS_COMUNS.has(nome)) {
    nomes.add(nome)
  }
}

const destino = new URL('../src/detectores/dados/primeiros-nomes.json', import.meta.url)
mkdirSync(new URL('.', destino), { recursive: true })
writeFileSync(destino, JSON.stringify([...nomes].sort()))
console.log(`${nomes.size} nomes gravados em ${destino.pathname}`)
