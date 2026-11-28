import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { studyStartMock, mockEmitSfx } = vi.hoisted(() => ({
  studyStartMock: vi.fn(),
  mockEmitSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: studyStartMock
}))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const ReviewInboxItemStub = defineComponent({
  name: 'ReviewInboxItem',
  props: ['deck', 'disabled'],
  emits: ['click'],
  setup(props, { emit }) {
    return () =>
      h('div', {
        'data-testid': 'review-inbox-item',
        'data-deck-id': props.deck.id,
        'data-disabled': String(!!props.disabled),
        onClick: () => emit('click')
      })
  }
})

// ── Component import (after mocks) ────────────────────────────────────────────

import { mountWith } from '@tests/helpers/mount'
import { buildList } from '@tests/helpers/pluck'
import ReviewInbox from '@/views/dashboard/review-inbox/index.vue'

// ── Fixtures ──────────────────────────────────────────────────────────────────

function deckAt(id) {
  const title = `Deck ${id}`

  return { id, title, due_count: id }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const inboxOptions = { shallow: true, stubs: { ReviewInboxItem: ReviewInboxItemStub } }

function mountInbox(due_decks, editing = false) {
  return mountWith(ReviewInbox, { ...inboxOptions, props: { due_decks, editing } })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ReviewInbox — editing mode disables item interaction', () => {
  test('passes disabled=true to every item when editing is true', () => {
    const wrapper = mountInbox(buildList(3, deckAt), true)
    wrapper.findAllComponents(ReviewInboxItemStub).forEach((item) => {
      expect(item.props('disabled')).toBe(true)
    })
  })

  test('clicking an item while editing plays ui.rejected and does not start a study session', async () => {
    const decks = buildList(3, deckAt)
    const wrapper = mountInbox(decks, true)

    await wrapper.findAll('[data-testid="review-inbox-item"]')[1].trigger('click')

    expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
    expect(studyStartMock).not.toHaveBeenCalled()
  })
})

describe('ReviewInbox — renders every due deck', () => {
  test('renders one item per due deck, with no VISIBLE_COUNT cap', () => {
    const wrapper = mountInbox(buildList(5, deckAt))
    expect(wrapper.findAll('[data-testid="review-inbox-item"]')).toHaveLength(5)
  })

  test('renders zero items when due_decks is empty', () => {
    const wrapper = mountInbox([])
    expect(wrapper.findAll('[data-testid="review-inbox-item"]')).toHaveLength(0)
  })
})

describe('ReviewInbox — clicking an item starts a study session for just that deck', () => {
  test('clicking a deck item calls study_session.start with only that deck', async () => {
    const decks = buildList(3, deckAt)
    const wrapper = mountInbox(decks)
    await wrapper.findAll('[data-testid="review-inbox-item"]')[1].trigger('click')
    expect(studyStartMock).toHaveBeenCalledWith('study-session', { deck_ids: [decks[1].id] })
  })

  test('does not play digi_powerdown when not editing', async () => {
    const decks = buildList(3, deckAt)
    const wrapper = mountInbox(decks)
    await wrapper.findAll('[data-testid="review-inbox-item"]')[1].trigger('click')
    expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.rejected')
  })
})

describe('ReviewInbox — clicking an item while editing', () => {
  test('plays ui.rejected and does not start a study session', async () => {
    const decks = buildList(3, deckAt)
    const wrapper = mountInbox(decks, true)
    await wrapper.findAll('[data-testid="review-inbox-item"]')[1].trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
    expect(studyStartMock).not.toHaveBeenCalled()
  })
})

describe('ReviewInbox — forwards editing as the disabled prop to each item', () => {
  test('forwards disabled=true to items when editing', () => {
    const wrapper = mountInbox(buildList(2, deckAt), true)
    const items = wrapper.findAllComponents(ReviewInboxItemStub)
    expect(items.every((i) => i.props('disabled') === true)).toBe(true)
  })

  test('forwards disabled=false to items when not editing', () => {
    const wrapper = mountInbox(buildList(2, deckAt), false)
    const items = wrapper.findAllComponents(ReviewInboxItemStub)
    expect(items.every((i) => i.props('disabled') === false)).toBe(true)
  })
})
