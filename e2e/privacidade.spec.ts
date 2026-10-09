import { expect, test } from '@playwright/test'
import { abrirSite, baixarArquivo, CONTRATO, enviarPdf, grupo } from './ajuda'

test('nenhuma requisição de rede depois que o site carregou', async ({ page }) => {
  await abrirSite(page)
  const requisicoes: string[] = []
  page.on('request', (r) => {
    if (!/^(blob|data):/.test(r.url())) requisicoes.push(r.url())
  })

  await enviarPdf(page, CONTRATO)
  await grupo(page, 'Paulo Lima').getByRole('button', { name: 'Sensível', exact: true }).click()
  await grupo(page, '10/09/2025').getByRole('button', { name: 'Não sensível' }).click()
  await baixarArquivo(page, 'Baixar texto')
  await baixarArquivo(page, 'Baixar PDF limpo')

  expect(requisicoes).toEqual([])
})

test('a página publicada traz CSP que bloqueia outras origens', async ({ page }) => {
  await page.goto('/')
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("connect-src 'self'")
  expect(csp).toContain("default-src 'self'")
})

test('o worker do PDF também recebe a CSP (cabeçalho HTTP)', async ({ page }) => {
  const resposta = page.waitForResponse((r) => /\/assets\/worker-.*\.js$/.test(r.url()))
  await page.goto('/')
  const csp = (await resposta).headers()['content-security-policy']
  expect(csp).toContain("connect-src 'self'")
})
