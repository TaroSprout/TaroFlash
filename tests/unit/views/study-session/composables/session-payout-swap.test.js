import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { useSessionPayoutSwap } from '@/views/study-session/composables/session-payout-swap'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => ({ prefers_reduced_motion: true })
}))

beforeEach(() => mockEmitSfx.mockClear())

function payout() {
  const el = document.createElement('div')
  const row = document.createElement('div')
  row.setAttribute('data-payout-drop', '')
  el.append(row)
  document.body.append(el)

  return el
}

describe('useSessionPayoutSwap', () => {
  test('plays a purchase jingle once as the payout falls away', () => {
    const swap = useSessionPayoutSwap({ chrome: { move: ref(null) } })

    swap.onLeave(payout(), () => {})

    const jingles = mockEmitSfx.mock.calls.filter(([role]) => role === 'shop.purchase')
    expect(jingles).toHaveLength(1)
  })
})
