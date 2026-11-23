import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import SessionStudying from '@/views/study-session/session-studying/index.vue'
import { slotStub } from '@tests/helpers/slot-stub'

// ── Helpers ───────────────────────────────────────────────────────────────────
// index.vue is a bare shell around card-stage — no rate() relay anymore.

const CardStageStub = defineComponent({
  name: 'CardStage',
  setup: () => slotStub('card-stage-stub')
})

function mountSessionStudying(stubs = { CardStage: CardStageStub }) {
  return mount(SessionStudying, {
    global: { stubs }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('SessionStudying (index.vue)', () => {
  // ── Structure ───────────────────────────────────────────────────────────────

  test('renders the session-flashcard root and card-stage', () => {
    const wrapper = mountSessionStudying()
    expect(wrapper.find('[data-testid="session-flashcard"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="study-session__main"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="card-stage-stub"]').exists()).toBe(true)
  })

  // ── clears the floating progress bar ──────────────────────────

  test('carries pt-9 so its content clears the floating header progress bar', () => {
    const wrapper = mountSessionStudying()
    expect(wrapper.find('[data-testid="session-flashcard"]').classes()).toContain('pt-9')
  })
})
