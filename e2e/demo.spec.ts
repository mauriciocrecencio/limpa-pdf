// Grava os quadros da demonstração da página inicial (src/assets/demo.webp).
// Só roda quando pedido:
//   FRAMES=/tmp/quadros npx playwright test demo
//   python3 scripts/montar-demo.py /tmp/quadros src/assets/demo.webp   (precisa de Pillow)
import { test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { pdfBruto } from '../src/testes/criar-pdf'
import { abrirSite } from './ajuda'

const DIR = process.env.FRAMES ?? ''

test.skip(!DIR, 'defina FRAMES para gravar a demonstração da página inicial')
test.setTimeout(120_000)

const LINHAS = [
  'CONTRATO DE PRESTAÇÃO DE SERVIÇOS',
  '',
  'Contratante: Construtora Horizonte Ltda.',
  'Responsável: Mariana Duarte, CPF 529.982.247-25',
  'Telefone (11) 98765-4321, e-mail mariana@horizonte.com.br',
  '',
  'A Construtora Horizonte se compromete a entregar a obra',
  'em noventa dias, com início em 10/03/2026. Os pagamentos',
  'à Construtora Horizonte serão feitos por transferência.',
]

/** Cursor, efeito de clique e legenda desenhados na página: o screencast não mostra o ponteiro. */
function encenar() {
  const estilo = document.createElement('style')
  estilo.textContent = `
    #cursor-falso { position: fixed; left: 0; top: 0; z-index: 10000; pointer-events: none; transform: translate(-3px, -2px); }
    .clique { position: fixed; z-index: 9999; width: 36px; height: 36px; margin: -18px 0 0 -18px; border-radius: 50%;
      background: rgba(23, 23, 23, 0.22); pointer-events: none; animation: clique 0.45s ease-out forwards; }
    @keyframes clique { from { transform: scale(0.2); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
    #legenda { position: fixed; z-index: 9998; transform: translateX(-50%); display: flex; align-items: center; gap: 12px;
      padding: 12px 20px 12px 12px; border-radius: 999px; background: #171717; color: #fafafa; font: 600 19px/1.2 'Figtree Variable', sans-serif;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3); white-space: nowrap; transition: opacity 0.25s, translate 0.3s cubic-bezier(.34,1.56,.64,1), scale 0.3s cubic-bezier(.34,1.56,.64,1); }
    #legenda.escondida { opacity: 0; translate: 0 12px; scale: 0.92; }
    #legenda b { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #22c55e; color: #171717; font-size: 16px; }
  `
  document.head.append(estilo)
  const cursor = document.createElement('div')
  cursor.id = 'cursor-falso'
  cursor.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 22 22"><path d="M3 2 L3 18 L7.5 14 L10.5 20.5 L13 19.4 L10.1 13 L16 13 Z" fill="#171717" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>'
  const legenda = document.createElement('div')
  legenda.id = 'legenda'
  legenda.className = 'escondida'
  document.body.append(cursor, legenda)
  document.addEventListener('mousemove', (e) => {
    cursor.style.left = e.clientX + 'px'
    cursor.style.top = e.clientY + 'px'
  }, true)
  document.addEventListener('mousedown', (e) => {
    const c = document.createElement('div')
    c.className = 'clique'
    c.style.left = e.clientX + 'px'
    c.style.top = e.clientY + 'px'
    document.body.append(c)
    setTimeout(() => c.remove(), 500)
  }, true)
}

/** Troca a legenda com uma saída e uma entrada (com um leve quique). */
async function legendar(page: Page, passo: string, texto: string) {
  await page.evaluate(async ([passo, texto]) => {
    const l = document.getElementById('legenda')!
    if (!l.classList.contains('escondida')) {
      l.classList.add('escondida')
      await new Promise((r) => setTimeout(r, 250))
    }
    l.innerHTML = `<b>${passo}</b>${texto}`
    // Centralizada no pé do recorte da folha (o mesmo que montar-demo.py usa).
    const f = document.querySelector('figure.pagina')!.getBoundingClientRect()
    l.style.left = f.x + f.width / 2 + 'px'
    l.style.top = f.y + 24 + 370 + 'px'
    l.classList.remove('escondida')
  }, [passo, texto] as const)
}

test('gravar demo', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 760 })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await abrirSite(page)
  const esc = (l: string) => l.replace(/[\\()]/g, (c) => '\\' + c)
  await page.locator('input[type=file]').setInputFiles({
    name: 'contrato.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(pdfBruto('BT /F1 15 Tf 24 TL 56 770 Td ' + LINHAS.map((l) => `(${esc(l)}) Tj T*`).join(' ') + ' ET')),
  })
  await page.locator('.camada-texto [data-i]').first().waitFor({ state: 'attached' })
  // Começa com o contrato limpo: a demonstração é sobre selecionar e tarjar à mão.
  // Um de cada vez: a lista se reorganiza a cada clique.
  const naoDecidido = page.locator('li.grupo button.manter[aria-pressed="false"]')
  while (await naoDecidido.count()) await naoDecidido.first().click()
  await page.waitForTimeout(600)
  await page.evaluate(encenar)
  const folha = (await page.locator('figure.pagina').boundingBox())!
  writeFileSync(`${DIR}/caixa.json`, JSON.stringify(folha))

  // Movimento com aceleração e frenagem, guiado pelo relógio: cada mouse.move demora, então
  // contar passos deixaria o cursor lento demais.
  let pos = { x: folha.x + 600, y: folha.y + 330 }
  const ir = async (x: number, y: number, ms = 550) => {
    const de = pos
    const inicio = Date.now()
    for (;;) {
      const t = Math.min(1, (Date.now() - inicio) / ms)
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      await page.mouse.move(de.x + (x - de.x) * e, de.y + (y - de.y) * e)
      if (t === 1) break
      await page.waitForTimeout(12)
    }
    pos = { x, y }
  }
  const caixa = (alvo: string) =>
    page.evaluate((alvo) => {
      const spans = [...document.querySelectorAll<HTMLElement>('.camada-texto [data-i]')]
      const i = spans.map((s) => s.textContent).join('').indexOf(alvo)
      const r = (s: HTMLElement) => {
        const b = s.getBoundingClientRect()
        return { x: b.x, y: b.y + b.height / 2, w: b.width }
      }
      return { a: r(spans[i]), b: r(spans[i + alvo.length - 1]) }
    }, alvo)

  /** Arrasta sobre o trecho e escolhe "Marcar todas as ocorrências" no pop-up. */
  async function tarjar(alvo: string) {
    const c = await caixa(alvo)
    await ir(c.a.x + 0.5, c.a.y, 700)
    await page.waitForTimeout(180)
    await page.mouse.down()
    await ir(c.b.x + c.b.w - 0.5, c.b.y, 140 + alvo.length * 28)
    await page.mouse.up()
    await page.waitForTimeout(650)
    const b = (await page.getByRole('button', { name: 'Marcar todas as ocorrências' }).boundingBox())!
    await ir(b.x + b.width * 0.4, b.y + b.height / 2, 500)
    await page.waitForTimeout(160)
    await page.mouse.down()
    await page.mouse.up()
    await ir(pos.x + 40, pos.y + 70, 400)
  }

  await page.mouse.move(pos.x, pos.y)
  const cdp = await page.context().newCDPSession(page)
  const frames: { t: number; arq: string }[] = []
  cdp.on('Page.screencastFrame', async (f) => {
    const arq = `f${String(frames.length).padStart(4, '0')}.png`
    frames.push({ t: f.metadata.timestamp!, arq })
    writeFileSync(`${DIR}/${arq}`, Buffer.from(f.data, 'base64'))
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })

  await legendar(page, '1', 'Selecione um trecho na página')
  await page.waitForTimeout(500)
  await tarjar('Construtora Horizonte')
  await legendar(page, '✓', 'As 3 ocorrências viraram tarja')
  await page.waitForTimeout(1300)

  await legendar(page, '2', 'Nomes, documentos, o que quiser')
  await tarjar('Mariana Duarte')
  await page.waitForTimeout(300)
  await tarjar('529.982.247-25')
  await page.waitForTimeout(250)
  await tarjar('mariana@horizonte.com.br')
  await legendar(page, '✓', 'Texto apagado de verdade no PDF final')
  await ir(pos.x + 120, pos.y + 20, 500)
  await page.waitForTimeout(2200)

  await cdp.send('Page.stopScreencast')
  writeFileSync(`${DIR}/frames.json`, JSON.stringify(frames))
})
