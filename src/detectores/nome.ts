import type { Achado } from '../tipos'
import listaNomes from './dados/primeiros-nomes.json'
import { contextoAntes, contextoDepois, semAcento } from './util'

const PRIMEIROS_NOMES: ReadonlySet<string> = new Set(listaNomes as string[])

const chave = (palavra: string) => semAcento(palavra).toUpperCase()

/** Palavra anterior que indica lugar ou instituição: "Rua Rosa Silva" não é pessoa. */
const PREFIXOS_LUGAR = new Set([
  'rua', 'r', 'avenida', 'av', 'travessa', 'alameda', 'praca', 'rodovia', 'estrada', 'largo', 'bairro',
  'cidade', 'municipio', 'comarca', 'estado', 'escola', 'colegio', 'hospital', 'edificio', 'condominio',
  'fazenda', 'sitio', 'vila', 'jardim', 'parque', 'banco', 'empresa', 'instituto', 'universidade',
  'fundacao', 'igreja', 'forum', 'loja', 'shopping', 'clinica', 'farmacia', 'hotel', 'teatro', 'museu',
])

/** Palavras capitalizadas que encerram o nome em vez de fazer parte dele. */
const FIM_DE_NOME = new Set([
  'CPF', 'RG', 'CNPJ', 'CNH', 'OAB', 'CEP', 'PIS', 'NIT', 'NIS', 'SR', 'SRA',
  'PORTADOR', 'PORTADORA', 'BRASILEIRO', 'BRASILEIRA', 'CASADO', 'CASADA', 'SOLTEIRO', 'SOLTEIRA',
  'DIVORCIADO', 'DIVORCIADA', 'VIUVO', 'VIUVA', 'RESIDENTE', 'DOMICILIADO', 'DOMICILIADA',
  'NASCIDO', 'NASCIDA', 'INSCRITO', 'INSCRITA', 'NATURAL', 'MAIOR', 'MENOR', 'RUA', 'AVENIDA',
  'EMAIL', 'TEL', 'TELEFONE', 'ENDERECO', 'PROFISSAO', 'ESTADO', 'DATA', 'ASSINATURA', 'NA', 'NO', 'EM', 'COM', 'QUE', 'PELO', 'PELA', 'AO', 'PARA',
])

const CONECTORES = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'di', 'du', 'van', 'von', 'del'])

const CONTEXTO_ANTES = new RegExp(
  String.raw`\b(nome( completo)?|requerente|requerid[oa]|autora?|reu|re|sra?|senhora?|dra?|paciente|cliente|` +
    String.raw`contratante|contratad[oa]|locadora?|locatari[oa]|outorgante|outorgad[oa]|testemunha|` +
    String.raw`assinad[oa] por|eu|beneficiari[oa]|titular|responsavel|filh[oa] de|pai|mae|conjuge|esposa|marido)` +
    String.raw`\s*[:.,\-]?\s*$`,
)
const CONTEXTO_DEPOIS =
  /^\s*,?\s*(portador|portadora|inscrit[oa]|cpf|rg\b|brasileir[oa]|casad[oa]|solteir[oa]|divorciad[oa]|viuv[oa]|nascid[oa]|residente|domiciliad[oa]|natural de|filh[oa] de)/

interface Palavra {
  texto: string
  inicio: number
  fim: number
}

const ehCapitalizada = (p: Palavra) => /^\p{Lu}/u.test(p.texto)

function palavras(texto: string): Palavra[] {
  return [...texto.matchAll(/[\p{L}'’]+/gu)].map((m) => ({ texto: m[0], inicio: m.index, fim: m.index + m[0].length }))
}

export function detectarNome(texto: string): Achado[] {
  const ps = palavras(texto)
  const achados: Achado[] = []
  // Só espaço (ou uma quebra de linha) entre as palavras de um mesmo nome.
  const juntas = (a: Palavra, b: Palavra) => /^[ \t]*\n?[ \t]*$/.test(texto.slice(a.fim, b.inicio)) && b.inicio > a.fim

  for (let i = 0; i < ps.length; i++) {
    const primeira = ps[i]
    if (!ehCapitalizada(primeira) || !PRIMEIROS_NOMES.has(chave(primeira.texto))) continue
    const anterior = ps[i - 1]
    if (anterior && juntas(anterior, primeira) && PREFIXOS_LUGAR.has(chave(anterior.texto).toLowerCase())) continue

    let ultima = i
    let capitalizadas = 1
    for (let k = i + 1; k < ps.length && k - i < 8; k++) {
      if (!juntas(ps[k - 1], ps[k])) break
      const p = ps[k]
      if (ehCapitalizada(p) && !CONECTORES.has(p.texto.toLowerCase())) {
        // "Fulano\nEndereço: ..." — palavra seguida de dois-pontos é rótulo, não sobrenome.
        if (FIM_DE_NOME.has(chave(p.texto)) || texto[p.fim] === ':') break
        ultima = k
        capitalizadas++
      } else if (CONECTORES.has(p.texto.toLowerCase()) && ps[k + 1] && juntas(p, ps[k + 1]) && ehCapitalizada(ps[k + 1])) {
        continue
      } else {
        break
      }
    }

    const inicio = primeira.inicio
    const fim = ps[ultima].fim
    const valor = texto.slice(inicio, fim)
    const contextoForte = CONTEXTO_ANTES.test(contextoAntes(texto, inicio, 30)) || CONTEXTO_DEPOIS.test(contextoDepois(texto, fim))
    i = ultima

    if (!contextoForte && capitalizadas < 2) continue
    achados.push({
      tipo: 'NOME',
      valor,
      inicio,
      fim,
      valorNormalizado: chave(valor).replace(/\s+/g, ' '),
      confianca: contextoForte ? 'certo' : 'duvida',
      motivo: contextoForte ? 'nome próprio com contexto de pessoa' : 'parece nome próprio',
    })
  }
  return achados
}
