import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import AwardAnnouncement from '@/views/study-session/session-studying/card/award-announcement.vue'

const { motion } = vi.hoisted(() => ({
  motion: {
    prefers_reduced_motion: false,
    quiet: false,
    factors: { finish_live: 0, finish_resident: 0 }
  }
}))
vi.mock('@/stores/motion', () => ({ useMotionStore: () => motion }))

const { flipEnterMock, flipLeaveMock } = vi.hoisted(() => ({
  flipEnterMock: vi.fn((_el, _axis, done) => setTimeout(() => done(), 0)),
  flipLeaveMock: vi.fn((_el, _axis, done) => setTimeout(() => done(), 0))
}))
vi.mock('@/utils/animations/flip', () => ({ flipEnter: flipEnterMock, flipLeave: flipLeaveMock }))

const { flings, holdThenFlingUpMock } = vi.hoisted(() => {
  const flings = []
  const holdThenFlingUpMock = vi.fn((el, { reduced, onExitStart }) => {
    const fling = { el, reduced, onExitStart, onComplete: undefined, kill: vi.fn() }
    fling.eventCallback = vi.fn((_name, callback) => (fling.onComplete = callback))
    flings.push(fling)
    return fling
  })
  return { flings, holdThenFlingUpMock }
})
vi.mock('@/utils/animations/card-fling', () => ({ holdThenFlingUp: holdThenFlingUpMock }))

const { emitSfxMock } = vi.hoisted(() => ({ emitSfxMock: vi.fn() }))
vi.mock('@/sfx/bus', async (importOriginal) => ({
  ...(await importOriginal()),
  emitSfx: emitSfxMock
}))

const announcement = { key: 'bank-score-1', reward: 'study.session_score', amount: 1, step: 0 }

function mountAnnouncement(props = {}) {
  return mount(AwardAnnouncement, {
    attachTo: document.body,
    props: { announcement, cover: {}, ...props },
    global: { stubs: { transition: false } }
  })
}

async function settle() {
  await expect.poll(() => holdThenFlingUpMock.mock.calls.length).toBe(1)
  await flushPromises()
}

beforeEach(() => {
  motion.prefers_reduced_motion = false
  flings.length = 0
  vi.clearAllMocks()
})

enableAutoUnmount(afterEach)

describe('AwardAnnouncement — flip', () => {
  test('opens on the deck cover', () => {
    const wrapper = mountAnnouncement()

    expect(wrapper.find('[data-testid="card-cover"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="award-announcement__reward"]').exists()).toBe(false)
    expect(holdThenFlingUpMock).not.toHaveBeenCalled()
  })

  test('flips over to the reward face with the award appearance', async () => {
    const wrapper = mountAnnouncement()
    await settle()

    const reward = wrapper.find('[data-testid="award-announcement__reward"]')
    expect(flipEnterMock).toHaveBeenCalled()
    expect(reward.exists()).toBe(true)
    expect(reward.attributes('data-palette')).toBe('teal')
    expect(reward.attributes('data-finish')).toBe('plain')
    expect(reward.attributes('data-front')).toBe('true')
    expect(reward.attributes('aria-label')).toBeTruthy()
  })

  test('shows the paperclips the award pays', async () => {
    const wrapper = mountAnnouncement()
    await settle()

    const amount = wrapper.find('[data-testid="payout-card-paperclips__amount"]')
    expect(amount.text()).toBe('1')
  })

  test('plays the card flip sound as it turns over', () => {
    mountAnnouncement()

    expect(emitSfxMock).toHaveBeenCalledWith('nav.page-forward')
  })

  test('holds the deal sound until the card starts to fly out', async () => {
    mountAnnouncement({ announcement: { ...announcement, step: 2 } })
    await settle()

    expect(emitSfxMock).not.toHaveBeenCalledWith('payout.deal-3')

    flings[0].onExitStart(0.25)

    expect(emitSfxMock).toHaveBeenCalledWith('payout.deal-3')
  })

  test('caps the deal sound at the top of the ladder', async () => {
    mountAnnouncement({ announcement: { ...announcement, step: 9 } })
    await settle()

    flings[0].onExitStart(0.25)

    expect(emitSfxMock).toHaveBeenCalledWith('payout.deal-5')
  })

  test('starts the hold and fling on the card once the flip completes', async () => {
    const wrapper = mountAnnouncement()
    await settle()

    expect(flings[0].reduced).toBe(false)
    expect(holdThenFlingUpMock).toHaveBeenCalledTimes(1)
    expect(flings[0].el).toBe(wrapper.find('[data-testid="award-announcement"]').element)
  })
})

describe('AwardAnnouncement — exit', () => {
  test('emits exit-start with the fling length when the fly-out begins', async () => {
    const wrapper = mountAnnouncement()
    await settle()

    flings[0].onExitStart(0.25)

    expect(wrapper.emitted('exit-start')).toEqual([[0.25]])
    expect(wrapper.emitted('done')).toBeUndefined()
  })

  test('emits done once the fling completes', async () => {
    const wrapper = mountAnnouncement()
    await settle()

    flings[0].onExitStart(0.25)
    flings[0].onComplete()

    expect(wrapper.emitted('done')).toHaveLength(1)
  })

  test('kills the fling on unmount', async () => {
    const wrapper = mountAnnouncement()
    await settle()

    wrapper.unmount()

    expect(flings[0].kill).toHaveBeenCalled()
  })
})

describe('AwardAnnouncement — reduced motion', () => {
  test('mounts on the reward face without flipping and starts the hold at once', async () => {
    motion.prefers_reduced_motion = true

    const wrapper = mountAnnouncement()
    await settle()

    expect(wrapper.find('[data-testid="award-announcement__reward"]').exists()).toBe(true)
    expect(flipEnterMock).not.toHaveBeenCalled()
    expect(holdThenFlingUpMock).toHaveBeenCalledTimes(1)
    expect(flings[0].reduced).toBe(true)
  })

  test('still emits exit-start and done in order', async () => {
    motion.prefers_reduced_motion = true

    const wrapper = mountAnnouncement()
    await settle()

    flings[0].onExitStart(0)
    flings[0].onComplete()

    expect(wrapper.emitted('exit-start')).toEqual([[0]])
    expect(wrapper.emitted('done')).toHaveLength(1)
  })
})
