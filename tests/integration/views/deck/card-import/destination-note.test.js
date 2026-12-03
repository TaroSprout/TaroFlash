import { describe, test, expect } from 'vite-plus/test'
import { DestinationNote } from '@tests/support/views/deck/sections/card-import/destination-note/destination-note'

describe('card-import/destination-note', () => {
  test('renders non-empty translated text (deck-view.card-import.destination is wired)', () => {
    const note = DestinationNote.mount({ shallow: true })
    const el = note.root
    expect(el.exists()).toBe(true)
    expect(el.text().length).toBeGreaterThan(0)
  })
})
