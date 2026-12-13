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

/** "Já decididos" fica na coluna direita, num accordion fechado: abre os dois. */
export async function abrirDecididos(page: Page) {
  await expect(page.locator('.lado.direita')).toBeAttached({ timeout: 30_000 })
  const mostrar = page.getByRole('button', { name: 'Mostrar já decididos' })
  if (await mostrar.isVisible()) await mostrar.click()
  const cabeca = page.locator('.cabeca-acordeao')
  if ((await cabeca.getAttribute('aria-expanded')) === 'false') await cabeca.click()
  await expect(page.locator('#lista-decididos')).toBeVisible()
}

export const grupo = (page: Page, valor: string) => page.locator(`li.grupo[data-valor="${valor}"]`)

export async function baixarArquivo(page: Page, botao: string): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: botao }).click()])
  return readFile((await download.path())!)
}

/** Arrasta o mouse sobre `trecho` na camada de texto da página, como uma pessoa selecionando. */
export async function selecionarNaPagina(page: Page, trecho: string) {
  await expect(page.locator('.camada-texto [data-i]').first()).toBeAttached()
  const caixas = await page.evaluate((alvo) => {
    const spans = [...document.querySelectorAll<HTMLElement>('.camada-texto [data-i]')]
    const texto = spans.map((s) => s.textContent).join('')
    const i = texto.indexOf(alvo)
    if (i < 0) throw new Error(`"${alvo}" não está na camada de texto`)
    spans[i].scrollIntoView({ block: 'center' })
    const caixa = (s: HTMLElement) => {
      const r = s.getBoundingClientRect()
      return { x: r.x, y: r.y + r.height / 2, w: r.width }
    }
    return [caixa(spans[i]), caixa(spans[i + alvo.length - 1])]
  }, trecho)
  const [primeiro, ultimo] = caixas
  await page.mouse.move(primeiro.x + 0.5, primeiro.y)
  await page.mouse.down()
  await page.mouse.move(ultimo.x + ultimo.w - 0.5, ultimo.y, { steps: 5 })
  await page.mouse.up()
}

/** Passa o mouse sobre o primeiro caractere de `trecho` na página. */
export async function passarMouse(page: Page, trecho: string) {
  await expect(page.locator('.camada-texto [data-i]').first()).toBeAttached()
  const alvo = await page.evaluate((t) => {
    const spans = [...document.querySelectorAll<HTMLElement>('.camada-texto [data-i]')]
    const i = spans.map((s) => s.textContent).join('').indexOf(t)
    spans[i].scrollIntoView({ block: 'center' })
    const r = spans[i].getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, trecho)
  await page.mouse.move(alvo.x, alvo.y)
}
