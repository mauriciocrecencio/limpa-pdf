import type { Achado } from '../tipos'
import { FIM_NUM, INICIO_NUM, buscar, contextoAntes } from './util'

const DATA = new RegExp(INICIO_NUM + String.raw`(?<v>(\d{2})[\/.-](\d{2})[\/.-](\d{4}))` + FIM_NUM, 'gdu')

export function detectarData(texto: string): Achado[] {
  const anoAtual = new Date().getFullYear()
  return buscar('DATA_NASCIMENTO', DATA, texto, (valor, inicio, _fim, m) => {
    const [dia, mes, ano] = [Number(m[2]), Number(m[3]), Number(m[4])]
    if (dia < 1 || dia > 31 || mes < 1 || mes > 12 || ano < 1900 || ano > anoAtual) return null
    const normalizado = `${m[4]}-${m[3]}-${m[2]}`
    if (/(nascimento|nascid[oa]|\bnasc\.|\bdn\b)/.test(contextoAntes(texto, inicio, 30))) {
      return { confianca: 'certo', motivo: 'data após "nascimento"', valorNormalizado: normalizado }
    }
    return { confianca: 'duvida', motivo: 'data (pode ser de nascimento)', valorNormalizado: normalizado }
  })
}
