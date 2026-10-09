import { describe, expect, test } from 'vitest'
import { analisar } from './analise'
import { paginaDe } from './testes/paginas-falsas'

describe('analisar', () => {
  test('PDF só com imagens é escaneado', () => {
    expect(analisar([paginaDe(0, [], 'imagem'), paginaDe(1, [], 'ilegivel')])).toBe('escaneado')
  })
  test('PDF misto lista as páginas não verificadas', () => {
    const r = analisar([paginaDe(0, ['CPF 529.982.247-25']), paginaDe(1, [], 'imagem')])
    if (r === 'escaneado') throw new Error('não devia ser escaneado')
    expect(r.naoVerificadas).toEqual([1])
    expect(r.decisoes.sensiveis().map((a) => a.tipo)).toEqual(['CPF'])
  })

  test('página com algum caractere ilegível é listada como parcialmente verificada', () => {
    const r = analisar([paginaDe(0, ['CPF 529.982.247-25']), paginaDe(1, ['Nome: \ufffd\ufffd\ufffd, ok texto normal aqui'])])
    if (r === 'escaneado') throw new Error('não devia ser escaneado')
    expect(r.parciais).toEqual([1])
    expect(r.naoVerificadas).toEqual([])
  })
})
