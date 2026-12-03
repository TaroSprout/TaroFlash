import { describe, test, expect } from 'vite-plus/test'
import { defineComponent } from 'vue'
import { SessionStudying } from '@tests/support/views/study-session/sections/session-studying/session-studying.js'
import { slotStub } from '@tests/helpers/slot-stub'

// ── Helpers ───────────────────────────────────────────────────────────────────
// index.vue is a bare shell around card-stage — no rate() relay anymore.

const CardStageStub = defineComponent({
  name: 'CardStage',
  setup: () => slotStub('card-stage-stub')
})

function mountSessionStudying(stubs = { CardStage: CardStageStub }) {
  return SessionStudying.mount({
    global: { stubs }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('SessionStudying (index.vue)', () => {
  // ── Structure ───────────────────────────────────────────────────────────────

  test('renders the session-flashcard root and card-stage', () => {
    const wrapper = mountSessionStudying()
    expect(wrapper.root.exists()).toBe(true)
    expect(wrapper.main.exists()).toBe(true)
    expect(wrapper.card_stage.exists()).toBe(true)
  })

  // ── clears the floating progress bar ──────────────────────────

  test('carries pt-9 so its content clears the floating header progress bar', () => {
    const wrapper = mountSessionStudying()
    expect(wrapper.root.classes()).toContain('pt-9')
  })
})
