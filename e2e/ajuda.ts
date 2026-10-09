import { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { criarPdf, type OpcoesPdf } from '../src/testes/criar-pdf'

export const CONTRATO: OpcoesPdf = {
  paginas: [
    [
      'Nome: Joao da Silva, brasileiro, CPF 529.982.247-25',
      'Telefone (11) 98765-4321, e-mail joao@exemplo.com.br',
      'Reuniao com Paulo Lima em 10/09/2025.',
    ],
    ['Segunda pagina: Paulo Lima assinou.'],
  ],
  autor: 'Joao da Silva',
}

export async function abrirSite(page: Page) {
  await page.goto('/')
  await expect(page.locator('html[data-motor="pronto"]')).toBeAttached({ timeout: 30_000 })
}

export async function enviarPdf(page: Page, opcoes: OpcoesPdf, nome = 'contrato.pdf') {
  await page.locator('input[type=file]').setInputFiles({
    name: nome,
    mimeType: 'application/pdf',
    buffer: Buffer.from(criarPdf(opcoes)),
  })
}

export const grupo = (page: Page, valor: string) => page.locator(`li.grupo[data-valor="${valor}"]`)

export async function baixarArquivo(page: Page, botao: string): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: botao }).click()])
  return readFile((await download.path())!)
}
