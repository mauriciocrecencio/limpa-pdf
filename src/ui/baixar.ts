/** Dispara o download de um arquivo gerado no navegador. */
export function baixar(conteudo: Uint8Array | string, nome: string, tipo: string) {
  const blob = new Blob([conteudo as BlobPart], { type: tipo })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** nomeSaida("contrato.pdf", "txt") -> "contrato-limpo.txt" */
export const nomeSaida = (original: string, extensao: string, sufixo = 'limpo') =>
  `${original.replace(/\.pdf$/i, '')}-${sufixo}.${extensao}`
