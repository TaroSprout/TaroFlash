import { test, expect, vi } from 'vite-plus/test'

const { inMock } = vi.hoisted(() => ({ inMock: vi.fn() }))

vi.mock('@/supabase-client', () => ({
  supabase: { from: () => ({ select: () => ({ in: inMock }) }) }
}))

import { fetchCardsByIds } from '@/api/cards/db/cards-by-ids'

test('returns the named cards with a text deck id', async () => {
  inMock.mockResolvedValueOnce({ data: [{ id: 1, deck_id: 10 }], error: null })
  expect(await fetchCardsByIds([1])).toEqual([{ id: 1, deck_id: '10' }])
  expect(inMock).toHaveBeenCalledWith('id', [1])
})
