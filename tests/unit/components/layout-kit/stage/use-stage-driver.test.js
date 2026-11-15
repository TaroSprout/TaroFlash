import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, ref } from 'vue'
import { useStageDriver } from '@/components/layout-kit/stage/use-stage-driver'

const { mockMotion, motionHandles } = vi.hoisted(() => {
  const motionHandles = []
  const mockMotion = vi.fn((build) => (el) => {
    const fromTo = vi.fn()
    build(el, { tl: { fromTo }, duration: (v) => v, ease: (v) => v })

    let resolveDone
    const done = new Promise((resolve) => {
      resolveDone = resolve
    })

    const handle = { done, cancel: vi.fn(), finish: vi.fn(), mark: vi.fn(), fromTo, resolveDone }
    motionHandles.push(handle)
    return handle
  })
  return { mockMotion, motionHandles }
})

vi.mock('@/utils/motion/driver', () => ({ motion: mockMotion }))

const { mockReserveHeightTween } = vi.hoisted(() => ({
  mockReserveHeightTween: vi.fn()
}))

vi.mock('@/components/layout-kit/stage/height-budget', () => ({
  reserveHeightTween: mockReserveHeightTween
}))

function makeBox({ width = 0, height = 0 } = {}) {
  const box = { offsetWidth: width, offsetHeight: height }
  const values = { width: '', height: '', overflow: '' }

  box.style = {
    get overflow() {
      return values.overflow
    },
    set overflow(v) {
      values.overflow = v
    },
    get width() {
      return values.width
    },
    set width(v) {
      values.width = v
      if (v) box.offsetWidth = parseFloat(v)
    },
    get height() {
      return values.height
    },
    set height(v) {
      values.height = v
      if (v) box.offsetHeight = parseFloat(v)
    },
    removeProperty(prop) {
      values[prop] = ''
    }
  }

  return box
}

let app

function withSetup(box) {
  let result
  app = createApp({
    setup() {
      result = useStageDriver(ref(box))
      return () => {}
    }
  })
  app.mount(document.createElement('div'))
  return result
}

beforeEach(() => {
  motionHandles.length = 0
  mockMotion.mockClear()
  mockReserveHeightTween.mockReset()
  mockReserveHeightTween.mockImplementation(() => vi.fn())
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useStageDriver', () => {
  describe('driveWidth', () => {
    test('tweens from the current width to the target with the caller-supplied duration and ease', () => {
      const box = makeBox({ width: 40 })
      const { driveWidth } = withSetup(box)

      driveWidth(120, { duration: 0.3, ease: 'power3.out' })

      expect(motionHandles[0].fromTo).toHaveBeenCalledWith(
        box,
        { width: 40 },
        expect.objectContaining({ width: 120, duration: 0.3, ease: 'power3.out' })
      )
    })

    test('a second driveWidth cancels the first handle and starts exactly one new tween', () => {
      const { driveWidth } = withSetup(makeBox({ width: 40 }))

      driveWidth(120, { duration: 0.3, ease: 'power3.out' })
      const first_handle = motionHandles[0]
      driveWidth(200, { duration: 0.3, ease: 'power3.out' })

      expect(first_handle.cancel).toHaveBeenCalledOnce()
      expect(mockMotion).toHaveBeenCalledTimes(2)
    })

    test('a driveHeight call supersedes an in-flight driveWidth handle', () => {
      const { driveWidth, driveHeight } = withSetup(makeBox({ width: 40, height: 40 }))

      driveWidth(120, { duration: 0.3, ease: 'power3.out' })
      const first_handle = motionHandles[0]
      driveHeight(200, { duration: 0.3, ease: 'linear' })

      expect(first_handle.cancel).toHaveBeenCalledOnce()
      expect(mockMotion).toHaveBeenCalledTimes(2)
    })

    test('cancel() on the returned change cancels the in-flight handle without a new tween', () => {
      const { driveWidth } = withSetup(makeBox({ width: 40 }))

      const { cancel } = driveWidth(120, { duration: 0.3, ease: 'power3.out' })
      cancel()

      expect(motionHandles[0].cancel).toHaveBeenCalledOnce()
      expect(mockMotion).toHaveBeenCalledTimes(1)
    })

    test('settled resolves once the tween completes and clears the clip', async () => {
      const box = makeBox({ width: 40 })
      const { driveWidth } = withSetup(box)

      const { settled } = driveWidth(120, { duration: 0.3, ease: 'power3.out' })
      expect(box.style.overflow).toBe('hidden')
      motionHandles[0].resolveDone()
      await settled

      expect(box.style.overflow).toBe('')
    })

    test('settled resolves for a change superseded by a newer driveWidth', async () => {
      const { driveWidth } = withSetup(makeBox({ width: 40 }))

      const { settled } = driveWidth(120, { duration: 0.3, ease: 'power3.out' })
      driveWidth(200, { duration: 0.3, ease: 'power3.out' })

      await expect(settled).resolves.toBeUndefined()
    })

    test('settled resolves when the component unmounts mid-tween', async () => {
      const { driveWidth } = withSetup(makeBox({ width: 40 }))

      const { settled } = driveWidth(120, { duration: 0.3, ease: 'power3.out' })
      app.unmount()

      await expect(settled).resolves.toBeUndefined()
    })

    test('snaps style.width and settles when the budget has no free slot', async () => {
      mockReserveHeightTween.mockReturnValue(null)
      const box = makeBox({ width: 40 })
      const { driveWidth } = withSetup(box)

      const { settled } = driveWidth(120, { duration: 0.3, ease: 'power3.out' })

      expect(mockMotion).not.toHaveBeenCalled()
      expect(box.style.width).toBe('120px')
      await settled
    })

    test('settles with no tween or reservation when the target equals the current width', async () => {
      const { driveWidth } = withSetup(makeBox({ width: 120 }))

      const { settled } = driveWidth(120)

      expect(mockMotion).not.toHaveBeenCalled()
      expect(mockReserveHeightTween).not.toHaveBeenCalled()
      await settled
    })
  })

  describe('driveHeight', () => {
    test('tweens the height axis from the measured height', () => {
      const box = makeBox({ height: 40 })
      const { driveHeight } = withSetup(box)

      driveHeight(100, { duration: 0.2, ease: 'linear' })

      expect(motionHandles[0].fromTo).toHaveBeenCalledWith(
        box,
        { height: 40 },
        expect.objectContaining({ height: 100, duration: 0.2, ease: 'linear' })
      )
    })

    test('falls back to the motion context duration and ease when none are given', () => {
      const { driveHeight } = withSetup(makeBox({ height: 40 }))

      driveHeight(100)

      expect(motionHandles[0].fromTo).toHaveBeenCalledWith(
        expect.anything(),
        { height: 40 },
        expect.objectContaining({ height: 100, duration: 200, ease: 'out' })
      )
    })

    test('a stale cancel() leaves the live change untouched', () => {
      const { driveHeight } = withSetup(makeBox({ height: 40 }))

      const { cancel: cancel_first } = driveHeight(120)
      driveHeight(200)
      cancel_first()

      expect(motionHandles[1].cancel).not.toHaveBeenCalled()
    })

    test('releases the budget reservation when the tween settles', async () => {
      const release = vi.fn()
      mockReserveHeightTween.mockReturnValue(release)
      const { driveHeight } = withSetup(makeBox({ height: 40 }))

      const { settled } = driveHeight(120)
      motionHandles[0].resolveDone()
      await settled

      expect(release).toHaveBeenCalled()
    })
  })

  describe('reservation release', () => {
    test("a superseded tween's late completion leaves the newer reservation held", async () => {
      const first_release = vi.fn()
      const second_release = vi.fn()
      mockReserveHeightTween.mockReturnValueOnce(first_release).mockReturnValueOnce(second_release)
      const { driveHeight } = withSetup(makeBox({ height: 40 }))

      driveHeight(100)
      const second = driveHeight(160)
      motionHandles[0].resolveDone()
      await motionHandles[0].done

      expect(first_release).toHaveBeenCalledTimes(1)
      expect(second_release).not.toHaveBeenCalled()
      motionHandles[1].resolveDone()
      await second.settled
      expect(second_release).toHaveBeenCalledTimes(1)
    })

    test('a natural completion releases once and a later cancel does not release again', async () => {
      const release = vi.fn()
      mockReserveHeightTween.mockReturnValue(release)
      const { driveHeight, cancel } = withSetup(makeBox({ height: 40 }))

      const { settled } = driveHeight(120)
      motionHandles[0].resolveDone()
      await settled
      cancel()

      expect(release).toHaveBeenCalledTimes(1)
    })
  })

  describe('from / handBack / onSettled', () => {
    test('from pins the start size before tweening from it', () => {
      const box = makeBox({ height: 40 })
      const { driveHeight } = withSetup(box)

      driveHeight(100, { from: 10 })

      expect(box.style.height).toBe('10px')
      expect(motionHandles[0].fromTo).toHaveBeenCalledWith(
        box,
        { height: 10 },
        expect.objectContaining({ height: 100 })
      )
    })

    test('handBack removes the pinned size and onSettled fires once the tween ends', async () => {
      const box = makeBox({ height: 40 })
      const onSettled = vi.fn()
      const { driveHeight } = withSetup(box)

      const { settled } = driveHeight(100, { handBack: true, onSettled })
      box.style.height = '100px'
      motionHandles[0].resolveDone()
      await settled

      expect(box.style.height).toBe('')
      expect(onSettled).toHaveBeenCalledOnce()
    })

    test('without handBack the final size stays pinned', async () => {
      const box = makeBox({ height: 40 })
      const { driveHeight } = withSetup(box)

      const { settled } = driveHeight(100)
      box.style.height = '100px'
      motionHandles[0].resolveDone()
      await settled

      expect(box.style.height).toBe('100px')
    })

    test('a snap fires onSettled and hands back immediately', async () => {
      mockReserveHeightTween.mockReturnValue(null)
      const box = makeBox({ height: 40 })
      const onSettled = vi.fn()
      const { driveHeight } = withSetup(box)

      const { settled } = driveHeight(100, { handBack: true, onSettled })
      await settled

      expect(onSettled).toHaveBeenCalledOnce()
      expect(box.style.height).toBe('')
    })

    test('a no-op drive with handBack releases the pinned size without onSettled', async () => {
      const box = makeBox({ height: 40 })
      const onSettled = vi.fn()
      const { driveHeight } = withSetup(box)

      const { settled } = driveHeight(40, { from: 40, handBack: true, onSettled })
      await settled

      expect(box.style.height).toBe('')
      expect(onSettled).not.toHaveBeenCalled()
    })

    test('a superseded tween does not fire its onSettled', async () => {
      const onSettled = vi.fn()
      const { driveHeight } = withSetup(makeBox({ height: 40 }))

      const { settled } = driveHeight(100, { onSettled })
      driveHeight(200)
      motionHandles[0].resolveDone()
      await settled

      expect(onSettled).not.toHaveBeenCalled()
    })
  })

  describe('claim / cancel', () => {
    test('claim cancels the running tween and reports ownership until the next claim or drive', () => {
      const { driveHeight, claim } = withSetup(makeBox({ height: 40 }))

      driveHeight(100)
      const isCurrent = claim()

      expect(motionHandles[0].cancel).toHaveBeenCalledOnce()
      expect(isCurrent()).toBe(true)
      driveHeight(200)
      expect(isCurrent()).toBe(false)
    })

    test('cancel stops the running tween and settles its promise', async () => {
      const { driveHeight, cancel } = withSetup(makeBox({ height: 40 }))

      const { settled } = driveHeight(100)
      cancel()

      expect(motionHandles[0].cancel).toHaveBeenCalledOnce()
      await expect(settled).resolves.toBeUndefined()
    })

    test('driving with no box mounted resolves immediately and starts nothing', async () => {
      let result
      app = createApp({
        setup() {
          result = useStageDriver(ref(null))
          return () => {}
        }
      })
      app.mount(document.createElement('div'))

      const { settled, cancel } = result.driveHeight(100)
      cancel()

      await settled
      expect(mockMotion).not.toHaveBeenCalled()
    })
  })
})
