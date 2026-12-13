import { expect, test } from '@playwright/test'
import { SessaoPdf, verificarResiduos } from '../src/pdf/motor'
import { normalizar } from '../src/texto/normalizar'
import { pdfBruto } from '../src/testes/criar-pdf'
import { abrirDecididos, abrirSite, baixarArquivo, CONTRATO, enviarPdf, grupo } from './ajuda'

test('revisa as dúvidas e baixa texto e PDF limpos', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)

  // Certos já vêm marcados; dúvidas bloqueiam os downloads.
  await abrirDecididos(page)
  await expect(grupo(page, '529.982.247-25').getByRole('button', { name: 'Sensível', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Precisam da sua decisão (2)' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Baixar PDF limpo' })).toBeDisabled()

  await grupo(page, 'Paulo Lima').getByRole('button', { name: 'Sensível', exact: true }).click()
  await grupo(page, '10/09/2025').getByRole('button', { name: 'Não sensível' }).click()
  await expect(page.getByRole('heading', { name: /Precisam da sua decisão/ })).toHaveCount(0)

  const txt = (await baixarArquivo(page, 'Baixar texto')).toString('utf8')
  expect(txt).toContain('Nome: [NOME_1], brasileiro, CPF [CPF_1]')
  expect(txt).toContain('Reuniao com [NOME_2] em 10/09/2025.')
  expect(txt).toContain('Segunda pagina: [NOME_2] assinou.')
  for (const v of ['529.982.247-25', '98765-4321', 'joao@exemplo.com.br', 'Joao da Silva', 'Paulo Lima']) {
    expect(txt).not.toContain(v)
  }

  const pdf = new Uint8Array(await baixarArquivo(page, 'Baixar PDF limpo'))
  await expect(page.getByText('PDF verificado')).toBeVisible()
  const sessao = SessaoPdf.abrir(pdf)
  if (typeof sessao === 'string') throw new Error(sessao)
  const texto = normalizar(sessao.extrair()).texto
  expect(texto).toContain('Segunda pagina:')
  expect(texto).toContain('10/09/2025')
  expect(verificarResiduos(pdf, ['529.982.247-25', '(11) 98765-4321', 'joao@exemplo.com.br', 'Joao da Silva', 'Paulo Lima'])).toEqual([])
})

test('marca termo manualmente', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await abrirDecididos(page)
  await page.getByLabel('Marcar outro texto como sensível').fill('reuniao')
  await page.getByRole('button', { name: 'Marcar' }).click()
  await expect(page.getByText('1 ocorrência(s) marcada(s).')).toBeVisible()
  await expect(grupo(page, 'Reuniao')).toBeVisible()
})

test('PDF escaneado é recusado com aviso', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, { paginas: [null] })
  await expect(page.getByRole('alert')).toContainText('escaneado')
})

test('PDF misto avisa páginas não verificadas', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, { paginas: [['CPF 529.982.247-25'], null] })
  await expect(page.getByRole('alert').first()).toContainText('A página 2 não tem texto legível')
})

test('PDF com senha', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, { paginas: [['CPF 529.982.247-25']], senha: 'abc' })
  await page.getByLabel(/Senha/).fill('errada')
  await page.getByRole('button', { name: 'Abrir' }).click()
  await expect(page.getByText('Senha incorreta.')).toBeVisible()
  await page.getByLabel(/Senha/).fill('abc')
  await page.getByRole('button', { name: 'Abrir' }).click()
  await abrirDecididos(page)
  await expect(grupo(page, '529.982.247-25')).toBeVisible()
})

test('arquivo que não é PDF', async ({ page }) => {
  await abrirSite(page)
  await page.locator('input[type=file]').setInputFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('oi') })
  await expect(page.getByRole('alert')).toContainText('não é um PDF válido')
})

test('mudar de ideia num item já decidido atualiza a tela e as saídas', async ({ page }) => {
  await abrirSite(page)
  await enviarPdf(page, CONTRATO)
  await abrirDecididos(page)
  const cpf = grupo(page, '529.982.247-25')
  await cpf.getByRole('button', { name: 'Não sensível' }).click()
  await expect(cpf.getByRole('button', { name: 'Não sensível' })).toHaveAttribute('aria-pressed', 'true')
  await expect(cpf.getByRole('button', { name: 'Sensível', exact: true })).toHaveAttribute('aria-pressed', 'false')

  await grupo(page, 'Paulo Lima').getByRole('button', { name: 'Sensível', exact: true }).click()
  await grupo(page, '10/09/2025').getByRole('button', { name: 'Não sensível' }).click()
  const paulo = grupo(page, 'Paulo Lima')
  await paulo.getByText('Decidir ocorrência por ocorrência').click()
  const segunda = paulo.getByRole('checkbox').nth(1)
  await segunda.uncheck()
  await paulo.getByRole('button', { name: 'Sensível', exact: true }).click()
  await expect(segunda).toBeChecked()

  const txt = (await baixarArquivo(page, 'Baixar texto')).toString('utf8')
  expect(txt).toContain('529.982.247-25')
  expect(txt).not.toContain('Paulo Lima')
})

test('PDF com camada oculta sai obrigatoriamente rasterizado', async ({ page }) => {
  await abrirSite(page)
  await page.locator('input[type=file]').setInputFiles({
    name: 'camadas.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(
      pdfBruto('BT /F1 11 Tf 50 700 Td (CPF 529.982.247-25) Tj ET', {
        ajustar: (doc) => {
          const g = doc.addObject({ Type: 'OCG', Name: 'Camada' })
          doc.getTrailer().get('Root').put('OCProperties', doc.addObject({ OCGs: [g], D: { OFF: [g] } }))
        },
      }),
    ),
  })
  const caixa = page.getByRole('checkbox', { name: 'Modo paranoico' })
  await expect(caixa).toBeChecked()
  await expect(caixa).toBeDisabled()
  await expect(page.getByText(/sair como imagem porque .*camadas/)).toBeVisible()
})
