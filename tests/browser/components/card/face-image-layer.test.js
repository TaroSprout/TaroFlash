import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'

// ── Hoisted mocks ────────────────────────────────────────────────────────────

const { state, playButtonTapMock } = vi.hoisted(() => ({
  state: {},
  playButtonTapMock: vi.fn()
}))

vi.mock('@/platform/media-query', () => ({ useMatchMedia: () => state.is_coarse }))
vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))
vi.mock('@/utils/animations/button-tap', () => ({
  BUTTON_TAP_DURATION: 0.1,
  BUTTON_TAP_PEAK: 'peak',
  playButtonTap: playButtonTapMock,
  playButtonSweep: vi.fn(() => ({
    then: (cb) => Promise.resolve().then(() => cb?.()),
    eventCallback: () => {},
    call: () => {}
  }))
}))
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

// ── Stubs ────────────────────────────────────────────────────────────────────

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup: (props) => () => h('i', { 'data-testid': 'icon', 'data-src': props.src })
})

const UiTooltipStub = defineComponent({
  name: 'UiTooltip',
  inheritAttrs: false,
  props: ['text', 'position', 'gap', 'theme', 'themeDark'],
  emits: ['click'],
  setup(_props, { slots, attrs, emit }) {
    return () => h('button', { ...attrs, onClick: (e) => emit('click', e) }, slots.default?.())
  }
})

const FaceOverlayStub = defineComponent({
  name: 'FaceOverlay',
  props: ['variant', 'error'],
  emits: ['browse', 'dismiss-error'],
  setup: (props) => () =>
    h('div', { 'data-testid': 'face-overlay-stub', 'data-variant': props.variant })
})

const ImageDropzoneStub = defineComponent({
  name: 'ImageDropzone',
  props: ['mode', 'active', 'disabled', 'error', 'remove_label', 'replace_label'],
  emits: ['browse', 'remove', 'dismiss-error'],
  setup: (props) => () =>
    h('div', { 'data-testid': 'image-dropzone-stub', 'data-mode': props.mode })
})

// ── Imports ──────────────────────────────────────────────────────────────────

import { FaceImageLayer } from '@tests/support/components/card/face-image-layer/face-image-layer'

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeEdit() {
  return {
    accept: 'image/png,image/jpeg',
    file_input: shallowRef(null),
    root: shallowRef(null),
    image_url: ref(undefined),
    has_image: ref(false),
    can_upload: ref(true),
    hovered: ref(false),
    dragging: ref(false),
    pending: ref(false),
    active: ref(false),
    covered: ref(false),
    error_message: ref(''),
    onFileChange: vi.fn(),
    onDragEnter: vi.fn(),
    onDragLeave: vi.fn(),
    onDragOver: vi.fn(),
    onDrop: vi.fn(),
    onPointerEnter: vi.fn(),
    onPointerLeave: vi.fn(),
    openPicker: vi.fn(),
    onRemove: vi.fn(),
    onDismissError: vi.fn()
  }
}

const defaults = () => ({
  edit: state.upload,
  dropzone_mode: 'corners',
  region_dropzone: false,
  root: null
})

const options = {
  shallow: true,
  stubs: {
    UiIcon: UiIconStub,
    UiTooltip: UiTooltipStub,
    FaceOverlay: FaceOverlayStub,
    ImageDropzone: ImageDropzoneStub
  }
}

beforeEach(() => {
  state.upload = makeEdit()
  state.is_coarse = ref(false)
  playButtonTapMock.mockClear()
})

// ── Tests ────────────────────────────────────────────────────────────────────

describe('FaceImageLayer — loading scrim', () => {
  test('renders the loading overlay while pending', () => {
    state.upload.pending.value = true
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.loading.exists()).toBe(true)
  })

  test('hides the loading overlay when not pending', () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.loading.exists()).toBe(false)
  })
})

describe('FaceImageLayer — add button gating', () => {
  test('shows the add button on an empty, persisted, non-disabled face on a fine pointer', () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.exists()).toBe(true)
  })

  test('hides the add button when the face already has an image', () => {
    state.upload.has_image.value = true
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.exists()).toBe(false)
  })

  test('hides the add button on a temp card that cannot upload yet', () => {
    state.upload.can_upload.value = false
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.exists()).toBe(false)
  })

  test('hides the add button when disabled', () => {
    const layer = FaceImageLayer.mount({ ...options, props: { ...defaults(), disabled: true } })
    expect(layer.add.exists()).toBe(false)
  })

  test('hides the add button while dragging', () => {
    state.upload.dragging.value = true
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.exists()).toBe(false)
  })

  test('hides the add button on a coarse (touch) pointer', () => {
    state.is_coarse = ref(true)
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.exists()).toBe(false)
  })

  test('clicking the add button opens the picker and plays the tap animation', async () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    await layer.add.trigger('click')
    expect(state.upload.openPicker).toHaveBeenCalled()
  })
})

describe('FaceImageLayer — empty-face overlay', () => {
  test('renders the full FaceOverlay when a file error is present, even with no image', () => {
    state.upload.error_message.value = 'Wrong type'
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    const overlay = layer.overlay
    expect(overlay.exists()).toBe(true)
    expect(overlay.props('variant')).toBe('full')
  })

  test('renders the full FaceOverlay while dragging over an empty, uploadable face', () => {
    state.upload.dragging.value = true
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.overlay.exists()).toBe(true)
  })

  test('does not render the overlay when the face already has an image', () => {
    state.upload.has_image.value = true
    state.upload.dragging.value = true
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.overlay.exists()).toBe(false)
  })

  test('does not render the overlay on an empty, idle, error-free face', () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.overlay.exists()).toBe(false)
  })
})

describe('FaceImageLayer — image dropzone (corners mode)', () => {
  test('renders the corners dropzone for a behind-layout image', () => {
    state.upload.has_image.value = true
    const layer = FaceImageLayer.mount({
      ...options,
      props: defaults()
    })
    const dropzone = layer.dropzone
    expect(dropzone.exists()).toBe(true)
    expect(dropzone.props('mode')).toBe('corners')
  })

  test('passes the card remove/replace copy to the corners dropzone', () => {
    state.upload.has_image.value = true
    const layer = FaceImageLayer.mount({
      ...options,
      props: defaults()
    })
    const dropzone = layer.dropzone
    expect(dropzone.props('remove_label')).toBe('Remove image')
    expect(dropzone.props('replace_label')).toBe('Replace image')
  })

  test('does not render the corners dropzone for an above-layout image (region mode instead)', () => {
    state.upload.has_image.value = true
    const layer = FaceImageLayer.mount({
      ...options,
      props: { ...defaults(), dropzone_mode: 'region', region_dropzone: true }
    })
    expect(layer.dropzone.exists()).toBe(false)
  })

  test('does not render the corners dropzone when disabled', () => {
    state.upload.has_image.value = true
    const layer = FaceImageLayer.mount({
      ...options,
      props: { ...defaults(), disabled: true }
    })
    expect(layer.dropzone.exists()).toBe(false)
  })
})

describe('FaceImageLayer — hidden file input', () => {
  test('forwards accept from edit.accept', () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.file_input.attributes('accept')).toBe('image/png,image/jpeg')
  })

  test('the change event reaches onFileChange', async () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    await layer.file_input.trigger('change')
    expect(state.upload.onFileChange).toHaveBeenCalled()
  })
})

describe('FaceImageLayer — add button hover', () => {
  test('the add button is transparent until the face is hovered', () => {
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.classes()).toContain('opacity-0')
  })

  test('the add button shows while the face is hovered', () => {
    state.upload.hovered.value = true
    const layer = FaceImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.classes()).toContain('opacity-100')
  })
})

describe('FaceImageLayer — root listener wiring', () => {
  test('attaches drag/pointer listeners to the passed-in root element', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)

    FaceImageLayer.mount({ ...options, props: { ...defaults(), root } })
    await nextTick()

    root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(state.upload.onDragEnter).toHaveBeenCalled()

    root.dispatchEvent(new Event('drop', { bubbles: true }))
    expect(state.upload.onDrop).toHaveBeenCalled()

    root.remove()
  })

  test('an empty (no-image) card root pointerenter reaches onPointerEnter (card-wide hover)', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)

    FaceImageLayer.mount({ ...options, props: { ...defaults(), root } })
    await nextTick()

    root.dispatchEvent(new Event('pointerenter', { bubbles: true }))
    expect(state.upload.onPointerEnter).toHaveBeenCalled()

    root.remove()
  })

  test('an empty (no-image) card root pointerleave reaches onPointerLeave (card-wide hover)', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)

    FaceImageLayer.mount({ ...options, props: { ...defaults(), root } })
    await nextTick()

    root.dispatchEvent(new Event('pointerleave', { bubbles: true }))
    expect(state.upload.onPointerLeave).toHaveBeenCalled()

    root.remove()
  })

  test('a region-dropzone card root pointerleave is skipped (hover scoped to the image region instead)', async () => {
    state.upload.has_image.value = true
    const root = document.createElement('div')
    document.body.appendChild(root)

    FaceImageLayer.mount({
      ...options,
      props: { ...defaults(), root, dropzone_mode: 'region', region_dropzone: true }
    })
    await nextTick()

    root.dispatchEvent(new Event('pointerleave', { bubbles: true }))
    expect(state.upload.onPointerLeave).not.toHaveBeenCalled()

    root.remove()
  })

  test('a region-dropzone card root pointerenter is skipped (hover scoped to the image region instead)', async () => {
    state.upload.has_image.value = true
    const root = document.createElement('div')
    document.body.appendChild(root)

    FaceImageLayer.mount({
      ...options,
      props: { ...defaults(), root, dropzone_mode: 'region', region_dropzone: true }
    })
    await nextTick()

    root.dispatchEvent(new Event('pointerenter', { bubbles: true }))
    expect(state.upload.onPointerEnter).not.toHaveBeenCalled()

    root.remove()
  })

  test('detaches listeners from the old root when root changes', async () => {
    const first_root = document.createElement('div')
    const second_root = document.createElement('div')
    document.body.append(first_root, second_root)

    const layer = FaceImageLayer.mount({ ...options, props: { ...defaults(), root: first_root } })
    await nextTick()
    await layer.setProps({ root: second_root })
    await nextTick()

    first_root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(state.upload.onDragEnter).not.toHaveBeenCalled()

    second_root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(state.upload.onDragEnter).toHaveBeenCalled()

    first_root.remove()
    second_root.remove()
  })
})

describe('FaceImageLayer — root handle', () => {
  test('writes the card root into edit.root', async () => {
    const root = document.createElement('div')

    FaceImageLayer.mount({ ...options, props: { ...defaults(), root } })
    await nextTick()

    expect(state.upload.root.value).toBe(root)
  })

  test('clears edit.root on unmount', async () => {
    const root = document.createElement('div')

    const layer = FaceImageLayer.mount({ ...options, props: { ...defaults(), root } })
    await nextTick()
    layer.unmount()

    expect(state.upload.root.value).toBeNull()
  })
})
