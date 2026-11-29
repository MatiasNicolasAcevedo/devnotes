import { describe, expect, it } from 'vitest'
import { lineDiff } from './lineDiff'

describe('lineDiff', () => {
  it('marca líneas iguales, agregadas y quitadas', () => {
    expect(lineDiff(['igual', 'anterior'], ['igual', 'actual'])).toEqual([
      { kind: 'equal', text: 'igual' },
      { kind: 'removed', text: 'anterior' },
      { kind: 'added', text: 'actual' },
    ])
  })

  it('representa una línea movida como una eliminación y una adición', () => {
    expect(lineDiff(['A', 'B', 'C'], ['B', 'C', 'A'])).toEqual([
      { kind: 'removed', text: 'A' },
      { kind: 'equal', text: 'B' },
      { kind: 'equal', text: 'C' },
      { kind: 'added', text: 'A' },
    ])
  })

  it('compara 2.000 líneas disjuntas en menos de 200 ms', () => {
    const before = Array.from({ length: 2_000 }, (_, index) => 'Anterior ' + index)
    const after = Array.from({ length: 2_000 }, (_, index) => 'Actual ' + index)
    const start = performance.now()
    const result = lineDiff(before, after)
    expect(performance.now() - start).toBeLessThan(200)
    expect(result).toHaveLength(4_000)
    expect(result.slice(0, 2_000).every(({ kind }) => kind === 'removed')).toBe(true)
    expect(result.slice(2_000).every(({ kind }) => kind === 'added')).toBe(true)
  })
})
