// Grava os quadros do GIF da página inicial (src/assets/demo-selecao.gif).
// Só roda quando pedido:
//   FRAMES=/tmp/quadros npx playwright test demo
//   python3 scripts/montar-gif-demo.py /tmp/quadros src/assets/demo-selecao.gif   (precisa de Pillow)
import { test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { pdfBruto } from '../src/testes/criar-pdf'
import { abrirSite } from './ajuda'

const DIR = process.env.FRAMES ?? ''

test.skip(!DIR, 'defina FRAMES para gravar o GIF da página inicial')

test('gravar demo', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await abrirSite(page)
  // Fonte grande para o texto continuar legível quando o GIF aparece reduzido.
  const linhas = [
    'CONTRATO DE PRESTAÇÃO DE SERVIÇOS',
    '',
    'Contratante: Construtora Horizonte Ltda.',
    'Responsável: Mariana Duarte, CPF 529.982.247-25',
    'Telefone (11) 98765-4321',
    '',
    'A Construtora Horizonte se compromete a entregar',
    'a obra em noventa dias. Os pagamentos à Construtora',
    'Horizonte serão feitos por transferência bancária.',
  ]
  const escapar = (l: string) => l.replace(/[\\()]/g, (c) => '\\' + c)
  await page.locator('input[type=file]').setInputFiles({
    name: 'contrato.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(
      pdfBruto('BT /F1 16 Tf 22 TL 50 780 Td ' + linhas.map((l) => `(${escapar(l)}) Tj T*`).join(' ') + ' ET'),
    ),
  })
  await page.locator('.camada-texto [data-i]').first().waitFor({ state: 'attached' })
  // Deixa tudo decidido antes de gravar: o GIF mostra só a seleção.
  for (;;) {
    const b = page.getByRole('button', { name: 'todos sensíveis' }).first()
    if (!(await b.count())) break
    await b.click()
  }
  await page.waitForTimeout(600)

  // Cursor falso: o vídeo do navegador não desenha o ponteiro.
  await page.evaluate(() => {
    const c = document.createElement('div')
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2 L3 18 L7.5 14 L10.5 20.5 L13 19.4 L10.1 13 L16 13 Z" fill="#000" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>'
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: '9999', pointerEvents: 'none', transform: 'translate(-3px,-2px)' })
    c.id = 'cursor-falso'
    document.body.append(c)
    document.addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px' }, true)
  })

  const caixas = await page.evaluate((alvo) => {
    const spans = [...document.querySelectorAll<HTMLElement>('.camada-texto [data-i]')]
    const i = spans.map((s) => s.textContent).join('').indexOf(alvo)
    const r = (s: HTMLElement) => { const b = s.getBoundingClientRect(); return { x: b.x, y: b.y + b.height / 2, w: b.width } }
    const f = document.querySelector('figure.pagina')!.getBoundingClientRect()
    return { a: r(spans[i]), b: r(spans[i + alvo.length - 1]), folha: { x: f.x, y: f.y } }
  }, 'Construtora Horizonte')
  writeFileSync(`${DIR}/caixa.json`, JSON.stringify(caixas.folha))

  await page.mouse.move(caixas.a.x + 330, caixas.a.y - 60)
  const cdp = await page.context().newCDPSession(page)
  const frames: { t: number; arq: string }[] = []
  cdp.on('Page.screencastFrame', async (f) => {
    const arq = `f${String(frames.length).padStart(4, '0')}.png`
    frames.push({ t: f.metadata.timestamp!, arq })
    writeFileSync(`${DIR}/${arq}`, Buffer.from(f.data, 'base64'))
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
  await page.waitForTimeout(600)
  await page.mouse.move(caixas.a.x + 0.5, caixas.a.y, { steps: 18 })
  await page.waitForTimeout(150)
  await page.mouse.down()
  await page.mouse.move(caixas.b.x + caixas.b.w - 0.5, caixas.b.y, { steps: 25 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  const botao = await page.getByRole('button', { name: 'Marcar todas as ocorrências' }).boundingBox()
  await page.mouse.move(botao!.x + botao!.width / 2, botao!.y + botao!.height / 2, { steps: 14 })
  await page.waitForTimeout(150)
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.move(caixas.a.x + 200, caixas.a.y + 190, { steps: 10 })
  await page.waitForTimeout(1500)
  await cdp.send('Page.stopScreencast')
  writeFileSync(`${DIR}/frames.json`, JSON.stringify(frames))
})
