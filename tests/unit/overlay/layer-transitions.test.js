import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { ref } from 'vue'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { useLayerTransitions } from '@/overlay/layer-transitions'
import { recedeModal } from '@/utils/animations/modal'

afterEach(() => {
  gsap.globalTimeline.clear()
})

function sheetTransitions() {
  return useLayerTransitions({
    options: ref({ base: 'center', sheet_below: '224x208' }),
    resolved: ref('sheet'),
    is_center_base: true,
    anchored: {},
    docked: undefined,
    motion: () => undefined
  })
}

describe('useLayerTransitions', () => {
  test('a sheet leave overwritten by a recede still finishes the transition', async () => {
    const el = document.createElement('div')
    const done = vi.fn()
    const { onLeave } = sheetTransitions()

    onLeave(el, done)
    const [leave] = gsap.getTweensOf(el)
    leave.progress(0.5)

    recedeModal(el, true)
    const recede = gsap.getTweensOf(el).find((tween) => tween !== leave)
    recede.progress(0.1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })

  test('a sheet enter left alone finishes the transition when it completes', async () => {
    const el = document.createElement('div')
    const done = vi.fn()
    const { onEnter } = sheetTransitions()

    onEnter(el, done)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    gsap.getTweensOf(el)[0].progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })
})
