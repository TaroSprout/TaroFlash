import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'
import { ImageDropzone } from '@tests/support/components/card/image-dropzone/image-dropzone'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// UiButton stub: forward attrs + native clicks, render default slot
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['iconOnly', 'iconLeft', 'size'],
  setup(_p, { slots }) {
    const attrs = useAttrs()
    return () => h('button', attrs, slots.default?.())
  }
})

// FaceOverlay stub — image-dropzone now delegates its scrim/error UI here
// (was inlined as its own __scrim/__error markup before this refactor).
const FaceOverlayStub = defineComponent({
  name: 'FaceOverlay',
  props: ['variant', 'error', 'heading', 'active'],
  emits: ['browse', 'dismiss-error'],
  setup(props, { emit }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'face-overlay-stub',
          'data-variant': props.variant,
          'data-error': props.error || undefined,
          'data-active': props.active || undefined
        },
        [
          h('button', {
            'data-testid': 'face-overlay-stub__browse',
            onClick: () => emit('browse')
          }),
          h('button', {
            'data-testid': 'face-overlay-stub__dismiss-error',
            onClick: () => emit('dismiss-error')
          })
        ]
      )
  }
})

const options = {
  shallow: true,
  stubs: { UiButton: UiButtonStub, FaceOverlay: FaceOverlayStub }
}

describe('ImageDropzone', () => {
  // ── data-mode attribute ─────────────────────────────────────────────────────

  test('renders with data-mode="region" in region mode', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region' } })
    expect(dropzone.root.attributes('data-mode')).toBe('region')
  })

  test('renders with data-mode="corners" in corners mode', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    expect(dropzone.root.attributes('data-mode')).toBe('corners')
  })

  // ── region mode structure ────────────────────────────────────────────────────

  test('region mode renders the <img> when image prop is set', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', image: 'https://example.com/img.jpg' }
    })
    const img = dropzone.image
    expect(img.exists()).toBe(true)
    expect(img.attributes('src')).toBe('https://example.com/img.jpg')
  })

  test('region mode does NOT render the img when image prop is absent', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region' } })
    expect(dropzone.image.exists()).toBe(false)
  })

  test('region mode renders the __remove button', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', image: 'https://example.com/img.jpg' }
    })
    expect(dropzone.remove.exists()).toBe(true)
  })

  test('region mode does NOT render the __replace button', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', image: 'https://example.com/img.jpg' }
    })
    expect(dropzone.replace.exists()).toBe(false)
  })

  // ── corners mode structure ───────────────────────────────────────────────────

  test('corners mode renders the __remove button', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    expect(dropzone.remove.exists()).toBe(true)
  })

  test('corners mode renders the __replace button', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    expect(dropzone.replace.exists()).toBe(true)
  })

  test('corners mode does NOT render the <img>', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'corners', image: 'https://example.com/img.jpg' }
    })
    expect(dropzone.image.exists()).toBe(false)
  })

  // ── disabled prop hides controls ────────────────────────────────────────────

  test('hides the __remove button when disabled in region mode', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: {
        mode: 'region',
        image: 'https://example.com/img.jpg',
        disabled: true
      }
    })
    expect(dropzone.remove.exists()).toBe(false)
  })

  test('hides the __replace button when disabled in corners mode', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners', disabled: true } })
    expect(dropzone.replace.exists()).toBe(false)
  })

  // ── FaceOverlay delegation ──────────────────────────────────────
  // image-dropzone now delegates its scrim/error chrome to <face-overlay> (an
  // "inset" variant) instead of rendering its own __scrim/__error markup.

  test('region mode renders the FaceOverlay (inset variant) when no error', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', image: 'https://example.com/img.jpg' }
    })
    const overlay = SlotProbe.in(dropzone, 'face-overlay-stub')
    expect(overlay.exists).toBe(true)
    expect(overlay.attr('data-variant')).toBe('inset')
  })

  test('corners mode does NOT render the FaceOverlay when there is no error', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    expect(SlotProbe.in(dropzone, 'face-overlay-stub').exists).toBe(false)
  })

  test('corners mode DOES render the FaceOverlay when there is an error', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'corners', error: 'File too large' }
    })
    expect(SlotProbe.in(dropzone, 'face-overlay-stub').exists).toBe(true)
  })

  test('forwards the error prop to the FaceOverlay', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', error: 'File too large' }
    })
    expect(SlotProbe.in(dropzone, 'face-overlay-stub').attr('data-error')).toBe('File too large')
  })

  test('forwards the active prop to the FaceOverlay', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region', active: true } })
    expect(SlotProbe.in(dropzone, 'face-overlay-stub').attr('data-active')).toBe('true')
  })

  test('the FaceOverlay browse click re-emits browse', async () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', image: 'https://example.com/img.jpg' }
    })
    await SlotProbe.in(dropzone, 'face-overlay-stub__browse').trigger('click')
    expect(dropzone.emitted('browse')).toHaveLength(1)
  })

  test('the FaceOverlay dismiss-error click re-emits dismiss-error', async () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region', error: 'oops' } })
    await SlotProbe.in(dropzone, 'face-overlay-stub__dismiss-error').trigger('click')
    expect(dropzone.emitted('dismiss-error')).toHaveLength(1)
  })

  // ── event contracts ───────────────────────────────────────────────────────────

  test('__replace click emits browse in corners mode', async () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    await dropzone.replace.trigger('click')
    expect(dropzone.emitted('browse')).toHaveLength(1)
  })

  test('__remove click emits remove', async () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'region', image: 'https://example.com/img.jpg' }
    })
    await dropzone.remove.trigger('click')
    expect(dropzone.emitted('remove')).toHaveLength(1)
  })

  // ── data-active attribute (root) ─────────────────────────────────────────────

  test('sets data-active on the root when active is true', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region', active: true } })
    expect(dropzone.root.attributes('data-active')).toBe('true')
  })

  test('data-active is absent on the root when active is false', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region', active: false } })
    expect(dropzone.root.attributes('data-active')).toBeUndefined()
  })

  test('data-active defaults to absent when active prop is omitted', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'region' } })
    expect(dropzone.root.attributes('data-active')).toBeUndefined()
  })

  // ── remove_label / replace_label are copy-agnostic ──────────
  // No baked-in default — the tooltip renders exactly the label the caller
  // passes; card callers pass the card wording (t('card.image-editor.*')).

  test('renders exactly the passed remove_label', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'corners', remove_label: 'Remove image' }
    })
    expect(dropzone.remove.text()).toBe('Remove image')
  })

  test('renders no label text when remove_label is omitted (no baked-in default)', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    expect(dropzone.remove.text()).toBe('')
  })

  test('renders exactly the passed replace_label', () => {
    const dropzone = ImageDropzone.mount({
      ...options,
      props: { mode: 'corners', replace_label: 'Replace image' }
    })
    expect(dropzone.replace.text()).toBe('Replace image')
  })

  test('renders no label text when replace_label is omitted (no baked-in default)', () => {
    const dropzone = ImageDropzone.mount({ ...options, props: { mode: 'corners' } })
    expect(dropzone.replace.text()).toBe('')
  })
})
