import { expect, test } from '@playwright/test'
import { abrirDecididos, abrirSite, baixarArquivo, CONTRATO, enviarPdf, grupo, passarMouse, selecionarNaPagina } from './ajuda'

test('selecionar texto na página e marcar como sensível', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await expect(page.locator('.camada-texto [data-i]').first()).toBeAttached()

  await selecionarNaPagina(page, 'Reuniao')
  const popup = page.getByRole('dialog', { name: 'Trecho selecionado' })
  await popup.getByRole('button', { name: 'Só este trecho' }).click()
  await expect(popup).toHaveCount(0)
  await abrirDecididos(page)
  await expect(grupo(page, 'Reuniao')).toBeVisible()

  await grupo(page, 'Paulo Lima').getByRole('button', { name: 'Sensível', exact: true }).click()
  await grupo(page, '10/09/2025').getByRole('button', { name: 'Não sensível' }).click()
  const txt = (await baixarArquivo(page, 'Baixar texto')).toString('utf8')
  expect(txt).toContain('[DADO_1] com [NOME_2]')
})

test('marcar todas as ocorrências a partir da seleção', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await selecionarNaPagina(page, 'pagina')
  // Marcar todas é o padrão: já vem com foco, então Enter confirma.
  await expect(page.getByRole('dialog', { name: 'Trecho selecionado' }).getByRole('button', { name: 'Marcar todas as ocorrências' })).toBeFocused()
  await page.keyboard.press('Enter')
  await abrirDecididos(page)
  await expect(grupo(page, 'pagina')).toBeVisible()
})

test('passar o mouse sobre um destaque permite decidir ali', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await expect(page.locator('.camada-texto [data-i]').first()).toBeAttached()

  await passarMouse(page, 'Paulo Lima')
  const popup = page.getByRole('dialog', { name: /Nome/ })
  await expect(popup).toContainText('Paulo Lima')
  await popup.getByRole('button', { name: 'Não sensível' }).click()
  await expect(popup.getByRole('button', { name: 'Não sensível' })).toHaveAttribute('aria-pressed', 'true')
  await abrirDecididos(page)
  await expect(grupo(page, 'Paulo Lima').getByRole('button', { name: 'Não sensível' })).toHaveAttribute('aria-pressed', 'true')
})

test('Esc fecha o pop-up de seleção', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await selecionarNaPagina(page, 'Reuniao')
  await expect(page.getByRole('dialog', { name: 'Trecho selecionado' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Trecho selecionado' })).toHaveCount(0)
})

test('arrastar uma seleção por cima de um destaque não abre o pop-up dele', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await expect(page.locator('.camada-texto [data-i]').first()).toBeAttached()
  const [inicio, fim] = await page.evaluate(() => {
    const spans = [...document.querySelectorAll<HTMLElement>('.camada-texto [data-i]')]
    const texto = spans.map((s) => s.textContent).join('')
    const centro = (s: HTMLElement) => {
      const r = s.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    // "Reuniao com Paulo Lima": o arrasto termina em cima do destaque de Paulo Lima.
    return [centro(spans[texto.indexOf('Reuniao')]), centro(spans[texto.indexOf('Lima em')])]
  })
  await page.mouse.move(inicio.x, inicio.y)
  await page.mouse.down()
  await page.mouse.move(fim.x, fim.y, { steps: 8 })
  await page.waitForTimeout(200)
  await expect(page.getByRole('dialog', { name: /Nome/ })).toHaveCount(0)
  await page.mouse.up()
  await expect(page.getByRole('dialog', { name: 'Trecho selecionado' })).toBeVisible()
})
