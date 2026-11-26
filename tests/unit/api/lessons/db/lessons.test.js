import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { buildList } from '@tests/helpers/pluck'

const { fromMock, rangeMock, sentenceTable } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rangeMock: vi.fn(),
  sentenceTable: { rows: [] }
}))

vi.mock('@/supabase-client', () => ({ supabase: { from: fromMock } }))
vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { fetchLesson } from '@/api/lessons/db/lessons'

// A chainable query that answers like PostgREST: `single()` for the lesson row,
// `range(from, to)` for a page of sentence rows.
function query() {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    single: () => Promise.resolve({ data: { id: 1, status: 'ready' }, error: null }),
    range: rangeMock
  }
  return chain
}

const rows = (count) => buildList(count, (ordinal) => ({ ordinal }), 0)

describe('fetchLesson', () => {
  beforeEach(() => {
    fromMock.mockReset()
    fromMock.mockImplementation(query)
    rangeMock.mockReset()
    rangeMock.mockImplementation((from, to) =>
      Promise.resolve({ data: sentenceTable.rows.slice(from, to + 1), error: null })
    )
  })

  test('reads every sentence of a lesson longer than one page', async () => {
    sentenceTable.rows = rows(2345)

    const lesson = await fetchLesson(1)

    expect(lesson.sentences.map((s) => s.ordinal)).toEqual(rows(2345).map((r) => r.ordinal))
    expect(rangeMock.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999]
    ])
  })

  test('reads a short lesson in one page', async () => {
    sentenceTable.rows = rows(3)

    const lesson = await fetchLesson(1)

    expect(lesson.sentences).toHaveLength(3)
    expect(rangeMock).toHaveBeenCalledTimes(1)
  })
})
