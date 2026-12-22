import { test, expect, vi, beforeEach } from 'vite-plus/test'

async function loadLastDeck() {
  vi.resetModules()
  const { useLastDeck } = await import('@/composables/last-deck')
  return useLastDeck()
}

beforeEach(() => localStorage.clear())

test('reads an id stored by an earlier release as text', async () => {
  localStorage.setItem('last-deck-id', '12')
  const { last_deck_id } = await loadLastDeck()
  expect(last_deck_id.value).toBe('12')
})

test('keeps the last used deck as text before and after a reload', async () => {
  const { last_deck_id, setLastDeck } = await loadLastDeck()
  setLastDeck('34')
  expect(last_deck_id.value).toBe('34')

  const reloaded = await loadLastDeck()
  expect(reloaded.last_deck_id.value).toBe('34')
})
