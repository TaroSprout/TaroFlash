import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useCardPreview } from '@/views/study-session/composables/card-preview'
import { withSetup } from '@tests/helpers/mount-composable'

function usePreview(next_card, { cover = ref(undefined) } = {}) {
  return useCardPreview({
    previewed_id: () => next_card.value?.id,
    covered_by: () => cover.value
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('useCardPreview', () => {
  let unmount

  beforeEach(() => {
    unmount = null
  })

  afterEach(() => {
    unmount?.()
  })

  // ── Initial state ──────────────────────────────────────────────────────────

  test('preview_style starts with opacity 0 and scale(0.9)', () => {
    const next_card = ref(undefined)
    const { result } = withSetup(() => usePreview(next_card))
    unmount = () => {}

    expect(result.preview_style.value.opacity).toBe(0)
    expect(result.preview_style.value.transform).toContain('scale(0.9)')
  })

  test('preview_style transition is none initially', () => {
    const next_card = ref(undefined)
    const { result } = withSetup(() => usePreview(next_card))
    unmount = () => {}

    expect(result.preview_style.value.transition).toBe('none')
  })

  // ── onDragProgress ────────────────────────────────────────────────────────

  test('onDragProgress updates preview_progress and transition duration', async () => {
    const next_card = ref(undefined)
    const { result } = withSetup(() => usePreview(next_card))
    unmount = () => {}

    result.onDragProgress(0.5, 0.3)
    await nextTick()

    expect(result.preview_style.value.opacity).toBeCloseTo(0.5)
    expect(result.preview_style.value.transition).toMatch(/0\.3s/)
  })

  test('onDragProgress with progress=1 sets opacity 1 and scale(1)', async () => {
    const next_card = ref(undefined)
    const { result } = withSetup(() => usePreview(next_card))
    unmount = () => {}

    result.onDragProgress(1, 0)
    await nextTick()

    expect(result.preview_style.value.opacity).toBe(1)
    expect(result.preview_style.value.transform).toContain('scale(1)')
  })

  test('onDragProgress with duration=0 gives transition:none', async () => {
    const next_card = ref(undefined)
    const { result } = withSetup(() => usePreview(next_card))
    unmount = () => {}

    result.onDragProgress(0.5, 0)
    await nextTick()

    expect(result.preview_style.value.transition).toBe('none')
  })

  test('preview resets to 0 when next_card id changes', async () => {
    const next_card = ref({ id: 1 })
    const { result } = withSetup(() => usePreview(next_card))
    unmount = () => {}

    result.onDragProgress(0.8, 0.2)
    await nextTick()
    expect(result.preview_style.value.opacity).toBeCloseTo(0.8)

    next_card.value = { id: 2 }
    await nextTick()

    expect(result.preview_style.value.opacity).toBe(0)
    expect(result.preview_style.value.transition).toBe('none')
  })

  test('keeps its progress while the previewed card stays the same', async () => {
    const next_card = ref({ id: 2 })
    const { result } = withSetup(() => usePreview(next_card))
    result.onDragProgress(1, 0.25)
    await nextTick()

    next_card.value = { id: 2 }
    await nextTick()

    expect(result.preview_style.value.opacity).toBe(1)
  })

  test('hides the preview while an award card covers it', async () => {
    const next_card = ref({ id: 2 })
    const cover = ref(undefined)
    const { result } = withSetup(() => usePreview(next_card, { cover }))
    result.onDragProgress(1, 0.25)
    await nextTick()

    cover.value = 'close-call-1'
    await nextTick()

    expect(result.preview_style.value.opacity).toBe(0)
    expect(result.preview_style.value.transition).toBe('none')
  })

  test('keeps the preview shown once the last award card leaves', async () => {
    const next_card = ref({ id: 2 })
    const cover = ref('close-call-1')
    const { result } = withSetup(() => usePreview(next_card, { cover }))
    result.onDragProgress(1, 0.25)
    await nextTick()

    cover.value = undefined
    await nextTick()

    expect(result.preview_style.value.opacity).toBe(1)
  })
})
