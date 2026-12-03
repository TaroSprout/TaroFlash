import '@/styles/main.css'
import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { mockUseMotionStore } = vi.hoisted(() => ({ mockUseMotionStore: vi.fn() }))

vi.mock('@/stores/motion', () => ({ useMotionStore: mockUseMotionStore }))

const { TranslationBand } =
  await import('@tests/support/views/reader/sections/translation-band/translation-band')

function mountBand(props = {}) {
  return TranslationBand.mount({
    props: { height: 80, translation: null, capped: false, ...props },
    attachTo: document.body
  })
}

const outer = (wrapper) => wrapper.root.element
const scroller = (wrapper) => wrapper.scroll.element

beforeEach(() => {
  mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: false })
})

describe('TranslationBand', () => {
  test('renders the translation text', () => {
    const wrapper = mountBand({ translation: 'hello world' })

    expect(wrapper.scroll.text()).toBe('hello world')
  })

  test('takes the height reserved for it', () => {
    const wrapper = mountBand({ height: 42 })

    expect(outer(wrapper).style.height).toBe('42px')
  })

  test('limits the translation scroller to the height', () => {
    const wrapper = mountBand({ height: 42 })

    expect(scroller(wrapper).style.maxHeight).toBe('42px')
  })

  test('catches pointer events when capped', () => {
    const wrapper = mountBand({ capped: true })

    expect(outer(wrapper).style.pointerEvents).toBe('auto')
  })

  test('lets pointer events through when not capped', () => {
    const wrapper = mountBand({ capped: false })

    expect(outer(wrapper).style.pointerEvents).toBe('none')
  })

  test('shows the whole translation when it fits, scrolling only past the height', async () => {
    const short = mountBand({ height: 300, translation: 'a short line' })
    const long = mountBand({ height: 60, translation: 'a long line '.repeat(80) })

    expect(scroller(short).scrollHeight).toBeLessThanOrEqual(scroller(short).clientHeight)
    expect(scroller(long).scrollHeight).toBeGreaterThan(scroller(long).clientHeight)
  })

  test('animates to a new height rather than jumping', async () => {
    const wrapper = mountBand({ height: 80 })

    await wrapper.setProps({ height: 160 })

    expect(outer(wrapper).style.height).toBe('80px')
    await vi.waitFor(() => expect(outer(wrapper).style.height).toBe('160px'))
  })

  test('a turn reversed mid-way animates back to the first height', async () => {
    const wrapper = mountBand({ height: 80 })

    await wrapper.setProps({ height: 160 })
    await wrapper.setProps({ height: 80 })

    await vi.waitFor(() => expect(outer(wrapper).style.height).toBe('80px'))
  })

  test('under reduced motion a new height lands instantly', async () => {
    mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: true })
    const wrapper = mountBand({ height: 80 })

    await wrapper.setProps({ height: 160 })

    expect(outer(wrapper).style.height).toBe('160px')
  })
})
