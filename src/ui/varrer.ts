import { cubicInOut, cubicOut } from 'svelte/easing'
import type { TransitionConfig } from 'svelte/transition'

const MOVIMENTO_REDUZIDO = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null

// Tarjas que nascem no mesmo instante (todas as ocorrências de um termo) entram uma depois da outra.
let lote = 0
let zerando = false

/**
 * A tarja entra varrendo da esquerda para a direita, como uma caneta; ao sair, recolhe.
 * Saída mais curta que a entrada: o sistema responde, a pessoa já decidiu.
 */
export function varrer(_no: Element, _params?: unknown, opcoes?: { direction?: 'in' | 'out' | 'both' }): TransitionConfig {
  if (MOVIMENTO_REDUZIDO?.matches) return { duration: 0 }
  if (opcoes?.direction === 'out') {
    return { duration: 180, easing: cubicOut, css: (t) => `clip-path: inset(-2px ${(1 - t) * 100}% -2px 0)` }
  }
  const ordem = lote++
  if (!zerando) {
    zerando = true
    queueMicrotask(() => {
      lote = 0
      zerando = false
    })
  }
  return {
    // Cascata curta: várias ocorrências do mesmo termo viram tarja quase juntas, mas em ordem.
    delay: Math.min(ordem, 10) * 55,
    duration: 320,
    easing: cubicInOut,
    css: (t) => `clip-path: inset(-2px ${(1 - t) * 100}% -2px 0)`,
  }
}
