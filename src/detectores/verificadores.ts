// Dígitos verificadores dos documentos brasileiros. Todas recebem só dígitos
// (ou, no CNPJ, os 14 caracteres alfanuméricos) e não aceitam sequências repetidas.
import { todosIguais } from './util'

export function cpfValido(d: string): boolean {
  if (!/^\d{11}$/.test(d) || todosIguais(d)) return false
  const dv = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const r = (soma * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

/** Aceita o CNPJ numérico e o alfanumérico (IN RFB 2.229/2024, vigente desde jul/2026). */
export function cnpjValido(c: string): boolean {
  const s = c.toUpperCase()
  if (!/^[A-Z0-9]{12}\d{2}$/.test(s) || todosIguais(s)) return false
  const valor = (ch: string) => ch.charCodeAt(0) - 48
  const dv = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    let soma = 0
    for (let i = 0; i < n; i++) soma += valor(s[i]) * pesos[i]
    const r = soma % 11
    return r < 2 ? 0 : 11 - r
  }
  return dv(12) === Number(s[12]) && dv(13) === Number(s[13])
}

export function pisValido(d: string): boolean {
  if (!/^\d{11}$/.test(d) || todosIguais(d)) return false
  const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  let soma = 0
  for (let i = 0; i < 10; i++) soma += Number(d[i]) * pesos[i]
  const r = 11 - (soma % 11)
  return (r >= 10 ? 0 : r) === Number(d[10])
}

export function tituloValido(d: string): boolean {
  if (!/^\d{12}$/.test(d) || todosIguais(d)) return false
  const uf = Number(d.slice(8, 10))
  if (uf < 1 || uf > 28) return false
  const spOuMg = uf === 1 || uf === 2
  const ajusta = (r: number) => (r === 10 ? 0 : r === 0 && spOuMg ? 1 : r)
  let soma = 0
  for (let i = 0; i < 8; i++) soma += Number(d[i]) * (i + 2)
  const dv1 = ajusta(soma % 11)
  const dv2 = ajusta((Number(d[8]) * 7 + Number(d[9]) * 8 + dv1 * 9) % 11)
  return dv1 === Number(d[10]) && dv2 === Number(d[11])
}

export function luhnValido(d: string): boolean {
  if (!/^\d{13,19}$/.test(d) || todosIguais(d)) return false
  let soma = 0
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    soma += n
  }
  return soma % 10 === 0
}
