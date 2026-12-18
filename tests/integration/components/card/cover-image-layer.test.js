import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { CoverImageLayer } from '@tests/support/components/card/cover-image-layer/cover-image-layer'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// ── Stubs ────────────────────────────────────────────────────────────────────

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['iconOnly', 'iconLeft'],
  emits: ['click'],
  setup(_props, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        { ...attrs, 'data-testid': attrs['data-testid'], onClick: (e) => emit('click', e) },
        slots.default?.()
      )
  }
})

const ImageDropzoneStub = defineComponent({
  name: 'ImageDropzone',
  // Boolean-typed so the shorthand `active` attribute (no explicit value) in
  // the real template coerces to `true` instead of the empty-string literal.
  props: { mode: String, active: Boolean, removeLabel: String, replaceLabel: String },
  emits: ['browse', 'remove'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'image-dropzone-stub', 'data-mode': props.mode }, [
        h('button', {
          'data-testid': 'image-dropzone-stub__browse',
          onClick: () => emit('browse')
        }),
        h('button', {
          'data-testid': 'image-dropzone-stub__remove',
          onClick: () => emit('remove')
        })
      ])
  }
})

const FaceOverlayStub = defineComponent({
  name: 'FaceOverlay',
  props: ['variant', 'error', 'heading'],
  emits: ['browse', 'dismiss-error'],
  setup(props, { emit }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'face-overlay-stub',
          'data-variant': props.variant,
          'data-error': props.error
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

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeImageEdit(overrides = {}) {
  return {
    accept: 'image/png,image/jpeg,image/webp,image/gif',
    // A real shallowRef, not a plain { value } object — the component binds
    // it with `:ref`, which Vue resolves as a proper Ref.
    file_input: shallowRef(null),
    root: shallowRef(null),
    dragging: { value: false },
    has_image: { value: false },
    error_message: { value: '' },
    onFileChange: vi.fn(),
    onDragEnter: vi.fn(),
    onDragLeave: vi.fn(),
    onDragOver: vi.fn(),
    onDrop: vi.fn(),
    openPicker: vi.fn(),
    onRemove: vi.fn(),
    onDismissError: vi.fn(),
    ...overrides
  }
}

const defaults = () => ({ edit: makeImageEdit(), root: null })

const options = {
  shallow: true,
  stubs: {
    UiButton: UiButtonStub,
    ImageDropzone: ImageDropzoneStub,
    FaceOverlay: FaceOverlayStub
  }
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('CoverImageLayer — add button (empty state)', () => {
  test('shows the add button on an empty, idle, error-free cover', () => {
    const layer = CoverImageLayer.mount({ ...options, props: defaults() })
    expect(layer.add.exists()).toBe(true)
  })

  test('hides the add button once an image is set', () => {
    const edit = makeImageEdit({ has_image: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.add.exists()).toBe(false)
  })

  test('hides the add button while dragging', () => {
    const edit = makeImageEdit({ dragging: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.add.exists()).toBe(false)
  })

  test('hides the add button while a validation error is showing', () => {
    const edit = makeImageEdit({ error_message: { value: 'too-large' } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.add.exists()).toBe(false)
  })

  test('clicking the add button calls openPicker', async () => {
    const edit = makeImageEdit()
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })

    await layer.add.trigger('click')

    expect(edit.openPicker).toHaveBeenCalled()
  })
})

describe('CoverImageLayer — replace/remove controls (image set)', () => {
  test('renders its own replace/remove buttons once an image is set, not the dropzone', () => {
    const edit = makeImageEdit({ has_image: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.replace.exists()).toBe(true)
    expect(layer.remove.exists()).toBe(true)
    expect(layer.dropzone.exists()).toBe(false)
  })

  test('hides the controls while dragging, even with an image set', () => {
    const edit = makeImageEdit({ has_image: { value: true }, dragging: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.replace.exists()).toBe(false)
    expect(layer.remove.exists()).toBe(false)
  })

  test('hides the controls while a validation error is showing', () => {
    const edit = makeImageEdit({
      has_image: { value: true },
      error_message: { value: 'invalid-type' }
    })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.replace.exists()).toBe(false)
    expect(layer.remove.exists()).toBe(false)
  })

  test('replace click calls openPicker', async () => {
    const edit = makeImageEdit({ has_image: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })

    await layer.replace.trigger('click')

    expect(edit.openPicker).toHaveBeenCalled()
  })

  test('remove click calls onRemove', async () => {
    const edit = makeImageEdit({ has_image: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })

    await layer.remove.trigger('click')

    expect(edit.onRemove).toHaveBeenCalled()
  })
})

describe('CoverImageLayer — full-face overlay (dragging / error)', () => {
  test('renders the full FaceOverlay while dragging', () => {
    const edit = makeImageEdit({ dragging: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    const overlay = layer.overlay
    expect(overlay.exists()).toBe(true)
    expect(overlay.props('variant')).toBe('full')
  })

  test('renders the full FaceOverlay when a validation error is present', () => {
    const edit = makeImageEdit({ error_message: { value: 'Image must be under 5 MB.' } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    const overlay = layer.overlay
    expect(overlay.exists()).toBe(true)
    expect(overlay.props('error')).toBe('Image must be under 5 MB.')
  })

  test('does not render the overlay on an idle, error-free, empty cover', () => {
    const layer = CoverImageLayer.mount({ ...options, props: defaults() })
    expect(layer.overlay.exists()).toBe(false)
  })

  test('the overlay browse click calls openPicker', async () => {
    const edit = makeImageEdit({ dragging: { value: true } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })

    await SlotProbe.in(layer, 'face-overlay-stub__browse').trigger('click')

    expect(edit.openPicker).toHaveBeenCalled()
  })

  test('the overlay dismiss-error click calls onDismissError', async () => {
    const edit = makeImageEdit({ error_message: { value: 'oops' } })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })

    await SlotProbe.in(layer, 'face-overlay-stub__dismiss-error').trigger('click')

    expect(edit.onDismissError).toHaveBeenCalled()
  })
})

describe('CoverImageLayer — hidden file input', () => {
  test('forwards accept from edit.accept', () => {
    const edit = makeImageEdit({ accept: 'image/png' })
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })
    expect(layer.file_input.attributes('accept')).toBe('image/png')
  })

  test('the change event reaches onFileChange', async () => {
    const edit = makeImageEdit()
    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit } })

    await layer.file_input.trigger('change')

    expect(edit.onFileChange).toHaveBeenCalled()
  })

  test('a click on the input does not bubble to a parent click handler', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const parentClick = vi.fn()
    container.addEventListener('click', parentClick)

    const layer = CoverImageLayer.mount({ ...options, props: defaults(), attachTo: container })
    await layer.file_input.trigger('click')

    expect(parentClick).not.toHaveBeenCalled()

    layer.unmount()
    container.remove()
  })
})

describe('CoverImageLayer — root listener wiring', () => {
  test('attaches drag listeners to the passed-in root element', async () => {
    const edit = makeImageEdit()
    const root = document.createElement('div')
    document.body.appendChild(root)

    CoverImageLayer.mount({ ...options, props: { ...defaults(), edit, root } })
    await nextTick()

    root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(edit.onDragEnter).toHaveBeenCalled()

    root.dispatchEvent(new Event('dragleave', { bubbles: true }))
    expect(edit.onDragLeave).toHaveBeenCalled()

    root.dispatchEvent(new Event('dragover', { bubbles: true }))
    expect(edit.onDragOver).toHaveBeenCalled()

    root.dispatchEvent(new Event('drop', { bubbles: true }))
    expect(edit.onDrop).toHaveBeenCalled()

    root.remove()
  })

  test('detaches listeners from the old root when root changes', async () => {
    const edit = makeImageEdit()
    const first_root = document.createElement('div')
    const second_root = document.createElement('div')
    document.body.append(first_root, second_root)

    const layer = CoverImageLayer.mount({
      ...options,
      props: { ...defaults(), edit, root: first_root }
    })
    await nextTick()
    await layer.setProps({ root: second_root })
    await nextTick()

    first_root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(edit.onDragEnter).not.toHaveBeenCalled()

    second_root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(edit.onDragEnter).toHaveBeenCalled()

    first_root.remove()
    second_root.remove()
  })

  test('detaches listeners from the root on unmount', async () => {
    const edit = makeImageEdit()
    const root = document.createElement('div')
    document.body.appendChild(root)

    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit, root } })
    await nextTick()
    layer.unmount()

    root.dispatchEvent(new Event('dragenter', { bubbles: true }))
    expect(edit.onDragEnter).not.toHaveBeenCalled()

    root.remove()
  })

  test('writes the card root into edit.root', async () => {
    const edit = makeImageEdit()
    const root = document.createElement('div')

    CoverImageLayer.mount({ ...options, props: { ...defaults(), edit, root } })
    await nextTick()

    expect(edit.root.value).toBe(root)
  })

  test('clears edit.root on unmount', async () => {
    const edit = makeImageEdit()
    const root = document.createElement('div')

    const layer = CoverImageLayer.mount({ ...options, props: { ...defaults(), edit, root } })
    await nextTick()
    layer.unmount()

    expect(edit.root.value).toBeNull()
  })

  test('is a no-op when root is null', async () => {
    const edit = makeImageEdit()
    expect(() =>
      CoverImageLayer.mount({ ...options, props: { ...defaults(), edit, root: null } })
    ).not.toThrow()
    await nextTick()
  })
})
