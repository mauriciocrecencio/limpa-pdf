import type { Achado } from '../tipos'
import { FIM_NUM, INICIO_NUM, buscar, contextoAntes } from './util'

const OCTETO = String.raw`(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)`
const IPV4 = new RegExp(INICIO_NUM + `${OCTETO}(?:\\.${OCTETO}){3}` + FIM_NUM, 'gdu')
// Pelo menos três ":" para não confundir com horário (10:30:45).
const IPV6 = /(?<![\w:])(?=(?:[0-9a-f]*:){3})(?:[0-9a-f]{1,4}:{1,2}){2,7}[0-9a-f]{1,4}(?![\w:])/gdi
const CONTEXTO_IP = /(\bip\b|ipv4|ipv6|endereco de rede)/

export function detectarIp(texto: string): Achado[] {
  const avaliar = (valor: string, inicio: number) =>
    CONTEXTO_IP.test(contextoAntes(texto, inicio, 30))
      ? { confianca: 'certo' as const, motivo: 'endereço IP', valorNormalizado: valor.toLowerCase() }
      : { confianca: 'duvida' as const, motivo: 'parece endereço IP', valorNormalizado: valor.toLowerCase() }
  return [...buscar('IP', IPV4, texto, avaliar), ...buscar('IP', IPV6, texto, avaliar)]
}

const DECIMAL = String.raw`-?\d{1,3}\.\d{4,}`
const ROTULADA = new RegExp(
  String.raw`\b(?<rotulo>latitude|lat|longitude|long|lng|lon)\b\.?\s*[:=]?\s*(?<v>${DECIMAL})` + FIM_NUM,
  'gdiu',
)
const PAR = new RegExp(INICIO_NUM + String.raw`(?<v>(?<lat>-?\d{1,2}\.\d{4,}),\s?(?<lon>-?\d{1,3}\.\d{4,}))` + FIM_NUM, 'gdu')
const GMS = /(?<!\d)\d{1,3}°\s?\d{1,2}['′]\s?\d{1,2}(?:[.,]\d+)?["″]\s?[NSEWLO](?!\p{L})/gdu

const MOTIVO = 'coordenada geográfica'

export function detectarCoordenada(texto: string): Achado[] {
  const rotuladas = buscar('COORDENADA', ROTULADA, texto, (valor, _i, _f, m) => {
    const limite = /^lat/i.test(m.groups!.rotulo) ? 90 : 180
    if (Math.abs(Number(valor)) > limite) return null
    return { confianca: 'certo', motivo: MOTIVO, valorNormalizado: valor }
  })
  const pares = buscar('COORDENADA', PAR, texto, (valor, _i, _f, m) => {
    if (Math.abs(Number(m.groups!.lat)) > 90 || Math.abs(Number(m.groups!.lon)) > 180) return null
    return { confianca: 'certo', motivo: MOTIVO, valorNormalizado: valor.replace(/\s/g, '') }
  })
  const gms = buscar('COORDENADA', GMS, texto, (valor) => ({
    confianca: 'certo',
    motivo: MOTIVO,
    valorNormalizado: valor.replace(/\s/g, '').toUpperCase(),
  }))
  return [...rotuladas, ...pares, ...gms]
}
