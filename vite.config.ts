import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'

// Só no build: em dev o Vite precisa de websocket e scripts inline para o HMR.
// A CSP impede o navegador de falar com qualquer outra origem.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ')

// A meta tag só vale para a página; o Web Worker (onde ficam os bytes do PDF)
// segue o cabeçalho HTTP da própria resposta. Por isso o build também gera
// `_headers` (formato aceito por Cloudflare Pages e Netlify) e o preview envia o cabeçalho.
const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n  Content-Security-Policy: ${CSP}\n` })
  },
})

export default defineConfig({
  plugins: [svelte(), csp()],
  // No GitHub Pages o site fica em /limpa-pdf/; local e testes continuam na raiz.
  base: process.env.BASE_PATH ?? '/',
  // O mupdf usa top-level await e carrega o próprio .wasm; o pré-bundle do Vite quebra isso.
  optimizeDeps: { exclude: ['mupdf'] },
  build: { target: 'esnext' },
  worker: { format: 'es' },
  preview: { headers: { 'Content-Security-Policy': CSP } },
})
