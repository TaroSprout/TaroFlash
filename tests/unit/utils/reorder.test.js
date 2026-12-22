import { describe, test, expect } from 'vite-plus/test'
import { resolveReorderAnchor } from '@/utils/reorder'

function c(id) {
  return { id: String(id) }
}

function unsaved(id) {
  return { id, pending: true }
}

describe('resolveReorderAnchor', () => {
  // dropping after 2nd row resolves to { anchor_id: that row, side: 'after' }
  test('dropping after the 2nd row (to=2) picks the row before as after-anchor', () => {
    const without = [c(1), c(2), c(3)]
    expect(resolveReorderAnchor(without, 2)).toEqual({ anchor_id: '2', side: 'after' })
  })

  // dropping at top (to=0) resolves to nearest right row with side='before'
  test('dropping at top (to=0) walks right and picks the first row as before-anchor', () => {
    const without = [c(1), c(2)]
    expect(resolveReorderAnchor(without, 0)).toEqual({ anchor_id: '1', side: 'before' })
  })

  test('skips a pending row on the left and walks right to the nearest saved one', () => {
    const without = [unsaved('new-1'), c(3)]
    expect(resolveReorderAnchor(without, 1)).toEqual({ anchor_id: '3', side: 'before' })
  })

  test('skips a pending row on the left and finds a saved row further left', () => {
    const without = [c(1), unsaved('new-2'), c(5)]
    expect(resolveReorderAnchor(without, 2)).toEqual({ anchor_id: '1', side: 'after' })
  })

  // returns null when no persisted neighbour exists
  test('returns null when no persisted neighbour exists (all pending or empty list)', () => {
    expect(resolveReorderAnchor([], 0)).toBeNull()
    expect(resolveReorderAnchor([unsaved('new-1'), unsaved('new-2')], 0)).toBeNull()
  })

  test('returns null when the only persisted row was the dragged one (single-row list)', () => {
    // without=[] because the single row is removed before calling this fn
    expect(resolveReorderAnchor([], 0)).toBeNull()
  })

  test('walking left from to takes the immediate left neighbour when it is persisted', () => {
    const without = [c(10), c(20), c(30)]
    expect(resolveReorderAnchor(without, 3)).toEqual({ anchor_id: '30', side: 'after' })
  })

  test('falls back to right walk when left has only pending rows', () => {
    const without = [unsaved('new-0'), unsaved('new-5'), c(7)]
    expect(resolveReorderAnchor(without, 2)).toEqual({ anchor_id: '7', side: 'before' })
  })

  // deck-reorder caller: dropping at the very first index
  test('dropping at the very first index (to=0) of a multi-row list', () => {
    const without = [c(100), c(200), c(300)]
    expect(resolveReorderAnchor(without, 0)).toEqual({ anchor_id: '100', side: 'before' })
  })

  // deck-reorder caller: dropping at the very last index
  test('dropping at the very last index (to=length) of a multi-row list', () => {
    const without = [c(100), c(200), c(300)]
    expect(resolveReorderAnchor(without, without.length)).toEqual({
      anchor_id: '300',
      side: 'after'
    })
  })

  // an anchor row missing an id resolves to a no-op/null, not a throw
  test('a row with a missing id is treated as unresolvable and skipped without throwing', () => {
    const without = [{}, {}]
    expect(() => resolveReorderAnchor(without, 1)).not.toThrow()
    expect(resolveReorderAnchor(without, 1)).toBeNull()
  })
})
