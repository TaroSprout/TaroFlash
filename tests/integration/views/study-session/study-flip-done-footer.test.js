import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { StudyFlipDoneFooter } from '@tests/support/views/study-session/sections/study-flip-done-footer/study-flip-done-footer.js'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('StudyFlipDoneFooter', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
  })

  test('renders the flip and done buttons', () => {
    const wrapper = StudyFlipDoneFooter.mount()
    expect(wrapper.flip.exists()).toBe(true)
    expect(wrapper.done.exists()).toBe(true)
  })

  // ── emits, no internal flip sfx of its own ─────────────────────
  // The Flip button carries no :sfx prop — whoever handles @flip decides
  // whether and what to play. Only Done carries its own cue (card.saved).

  test('clicking flip emits "flip" and nothing else, and plays no press sound', async () => {
    const wrapper = StudyFlipDoneFooter.mount()
    await wrapper.flip.trigger('click')

    expect(wrapper.emitted('flip')).toHaveLength(1)
    expect(wrapper.emitted('done')).toBeUndefined()
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('clicking done emits "done" and nothing else, and plays card.saved', async () => {
    const wrapper = StudyFlipDoneFooter.mount()
    await wrapper.done.trigger('click')

    expect(wrapper.emitted('done')).toHaveLength(1)
    expect(wrapper.emitted('flip')).toBeUndefined()
    expect(mockEmitSfx).toHaveBeenCalledWith('card.saved')
  })
})
