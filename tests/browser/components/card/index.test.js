import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'
import { Card } from '@tests/support/components/card/card'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// Stub GSAP so transition hooks don't error in browser mode
vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn((_el, _from, to) => to?.onComplete?.()),
    to: vi.fn((_el, opts) => opts?.onComplete?.())
  }
}))

// Card's flip transition now delegates to flipEnter/flipLeave instead of an
// inline GSAP copy — spy on the util so the delegation + the
// flip-complete/flip-out-complete emits can be asserted directly. onComplete
// fires asynchronously, like the real GSAP animation — calling it
// synchronously races Vue's own transition lifecycle and throws.
const { flipEnterMock, flipLeaveMock } = vi.hoisted(() => ({
  flipEnterMock: vi.fn((_el, _axis, onComplete) => setTimeout(() => onComplete?.(), 0)),
  flipLeaveMock: vi.fn((_el, _axis, onComplete) => setTimeout(() => onComplete?.(), 0))
}))
vi.mock('@/utils/animations/flip', () => ({
  flipEnter: flipEnterMock,
  flipLeave: flipLeaveMock
}))

// CardFace stub that renders its #image and #editor named slots so slot-
// forwarding tests can observe what the Card passes through.
const CardFaceStub = defineComponent({
  name: 'CardFace',
  props: ['image', 'text', 'mode', 'attributes'],
  setup(props, { slots }) {
    return () =>
      h('div', { 'data-testid': 'card-face-stub', 'data-image': props.image }, [
        h('div', { 'data-testid': 'card-face-stub__image-slot' }, slots.image?.()),
        h('div', { 'data-testid': 'card-face-stub__editor-slot' }, slots.editor?.())
      ])
  }
})

const defaults = { side: 'front' }

const options = {
  shallow: true,
  stubs: { UiCardFrame: false, CardFace: CardFaceStub }
}

const { emitSfxMock } = vi.hoisted(() => ({ emitSfxMock: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: emitSfxMock, emitHoverSfx: vi.fn() }))

const FaceImageLayerStub = defineComponent({
  name: 'FaceImageLayer',
  props: ['edit', 'dropzone_mode', 'region_dropzone', 'root', 'disabled'],
  setup() {
    return () => h('div', { 'data-testid': 'face-image-layer-stub' })
  }
})

function makeFaceEdit(overrides = {}) {
  return {
    image_url: ref(undefined),
    has_image: ref(false),
    can_upload: ref(true),
    hovered: ref(false),
    dragging: ref(false),
    pending: ref(false),
    active: ref(false),
    covered: ref(false),
    error_message: ref(''),
    onPointerEnter: vi.fn(),
    onPointerLeave: vi.fn(),
    openPicker: vi.fn(),
    onRemove: vi.fn(),
    onDismissError: vi.fn(),
    ...overrides
  }
}

const editable_options = {
  shallow: true,
  stubs: { UiCardFrame: false, CardFace: CardFaceStub, FaceImageLayer: FaceImageLayerStub }
}

describe('Card (cover side)', () => {
  // ── Cover rendering ──────────────────────────────��────────────────────────────

  test('renders card-cover-stub when side is cover', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'cover' } })
    expect(card.cover.exists()).toBe(true)
  })

  test('does not render card-cover-stub when side is front', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'front' } })
    expect(card.cover.exists()).toBe(false)
  })

  test('does not render card-cover-stub when side is back', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'back' } })
    expect(card.cover.exists()).toBe(false)
  })

  // ── cover_config forwarding ──────────────────────────────��────────────────────

  test('passes cover_config to card-cover', () => {
    const cover_config = { bg_color: 'blue-500', pattern: 'stars' }
    const card = Card.mount({ ...options, props: { ...defaults, side: 'cover', cover_config } })
    const coverStub = card.cover
    expect(coverStub.props('cover')).toEqual(cover_config)
  })

  test('passes undefined cover_config when not provided', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'cover' } })
    const coverStub = card.cover
    expect(coverStub.props('cover')).toBeUndefined()
  })

  // ── error prop → data-error attribute (drives red outline in CSS) ────────────

  test('does not set data-error on the root when error is false', () => {
    const card = Card.mount({ ...options, props: { ...defaults, error: false } })
    expect(card.root.attributes('data-error')).toBeUndefined()
  })

  test('does not set data-error on the root when error is omitted (defaults to false)', () => {
    const card = Card.mount({ ...options, props: defaults })
    expect(card.root.attributes('data-error')).toBeUndefined()
  })

  test('sets data-error on the root when error is true', () => {
    const card = Card.mount({ ...options, props: { ...defaults, error: true } })
    // Binding uses `error || undefined` so the attribute is absent when false
    // and present when true; we don't assert a specific value string.
    expect(card.root.attributes('data-error')).toBeDefined()
  })

  test('does not set data-palette on the root when error is false', () => {
    const card = Card.mount({ ...options, props: { ...defaults, error: false } })
    expect(card.root.attributes('data-palette')).toBeUndefined()
  })

  test('sets data-palette="danger" on the root when error is true', () => {
    const card = Card.mount({ ...options, props: { ...defaults, error: true } })
    expect(card.root.attributes('data-palette')).toBe('danger')
  })

  // ── shimmer prop ─────────────────────────────────────────────

  test('renders .card-shimmer overlay when shimmer=true', () => {
    const card = Card.mount({ ...options, props: { ...defaults, shimmer: true } })
    expect(card.shimmer.exists()).toBe(true)
  })

  test('does not render .card-shimmer overlay when shimmer=false', () => {
    const card = Card.mount({ ...options, props: { ...defaults, shimmer: false } })
    expect(card.shimmer.exists()).toBe(false)
  })

  test('does not render .card-shimmer when shimmer is omitted (defaults to false)', () => {
    const card = Card.mount({ ...options, props: defaults })
    expect(card.shimmer.exists()).toBe(false)
  })
})

describe('Card slot-forwarding', () => {
  // ── #image slot forwarding ────────────────────────────────────────────────────
  // The card forwards the caller's #image slot to the active face's #image slot.
  // When no #image slot is provided the face uses its default <img> from the
  // `image` prop. This is a regression guard — an unfilled forwarded slot must
  // not blank out images in study/grid views.

  test('forwards the #image slot to the front face', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'front' },
      slots: { image: '<div data-testid="slot-content">x</div>' }
    })
    expect(SlotProbe.in(card, 'slot-content').exists).toBe(true)
  })

  test('forwards the #image slot to the back face', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'back' },
      slots: { image: '<div data-testid="slot-content">x</div>' }
    })
    expect(SlotProbe.in(card, 'slot-content').exists).toBe(true)
  })

  test('renders default <img> from front_image_path when no #image slot is provided', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'front', front_image_path: 'cards/front.jpg' }
    })
    // The default slot in card-face renders an <img> — card-face-stub exposes
    // via findComponent since shallowMount stubs the inner CardFace.
    const face = card.face
    expect(face.props('image')).toContain('cards/front.jpg')
  })

  test('renders default <img> from back_image_path when no #image slot is provided', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'back', back_image_path: 'cards/back.jpg' }
    })
    const face = card.face
    expect(face.props('image')).toContain('cards/back.jpg')
  })

  test('passes card_attributes.front to the front face', () => {
    const card_attributes = { front: { image_layout: 'behind' }, back: {} }
    const card = Card.mount({ ...options, props: { ...defaults, side: 'front', card_attributes } })
    const face = card.face
    expect(face.props('attributes')).toEqual({ image_layout: 'behind' })
  })

  test('passes card_attributes.back to the back face', () => {
    const card_attributes = { front: {}, back: { image_layout: 'below' } }
    const card = Card.mount({ ...options, props: { ...defaults, side: 'back', card_attributes } })
    const face = card.face
    expect(face.props('attributes')).toEqual({ image_layout: 'below' })
  })
})

describe('Card — flip delegates to flipEnter/flipLeave', () => {
  // @vue/test-utils auto-stubs <transition> by default, which never invokes
  // @enter/@leave — unstub it here so the real transition lifecycle (and the
  // card's onEnter/onLeave delegation to flip.ts) actually runs. The mocked
  // flipEnter/flipLeave call onComplete asynchronously, like the real GSAP
  // animation would — calling it synchronously races Vue's own transition
  // book-keeping and throws.

  test('emits flip-complete once flipEnter completes', async () => {
    const card = Card.mount({ props: { side: 'cover' }, stubs: { transition: false } })
    await card.setProps({ side: 'front' })
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(flipEnterMock).toHaveBeenCalledWith(expect.anything(), 'y', expect.any(Function))
    expect(card.emitted('flip-complete')).toBeTruthy()
  })

  test('emits flip-out-complete once flipLeave completes', async () => {
    const card = Card.mount({ props: { side: 'cover' }, stubs: { transition: false } })
    await card.setProps({ side: 'front' })
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(flipLeaveMock).toHaveBeenCalledWith(expect.anything(), 'y', expect.any(Function))
    expect(card.emitted('flip-out-complete')).toBeTruthy()
  })

  test('flips front to back, swapping one face for the other', async () => {
    const card = Card.mount({
      props: { side: 'front', front_text: 'Q', back_text: 'A' },
      stubs: { transition: false }
    })
    flipEnterMock.mockClear()
    flipLeaveMock.mockClear()

    await card.setProps({ side: 'back' })
    await vi.waitFor(() => expect(card.emitted('flip-complete')).toBeTruthy())

    expect(flipLeaveMock).toHaveBeenCalledOnce()
    expect(flipEnterMock).toHaveBeenCalledOnce()
    expect(card.face.attributes('data-testid')).toBe('card-face__back')
  })

  test('flips back to front', async () => {
    const card = Card.mount({ props: { side: 'back' }, stubs: { transition: false } })

    await card.setProps({ side: 'front' })
    await vi.waitFor(() => expect(card.emitted('flip-complete')).toBeTruthy())

    expect(card.face.attributes('data-testid')).toBe('card-face__front')
  })
})

describe('Card — caller face overrides', () => {
  test('a #front override replaces the front face', () => {
    const card = Card.mount({
      ...options,
      props: { side: 'front' },
      slots: { front: '<div data-testid="front-override">f</div>' }
    })
    expect(SlotProbe.in(card, 'front-override').exists).toBe(true)
    expect(card.face.exists()).toBe(false)
  })

  test('a #back override replaces the back face', () => {
    const card = Card.mount({
      ...options,
      props: { side: 'back' },
      slots: { back: '<div data-testid="back-override">b</div>' }
    })
    expect(SlotProbe.in(card, 'back-override').exists).toBe(true)
    expect(card.face.exists()).toBe(false)
  })

  test('a #front override does not apply on the back side', () => {
    const card = Card.mount({
      ...options,
      props: { side: 'back' },
      slots: { front: '<div data-testid="front-override">f</div>' }
    })
    expect(SlotProbe.in(card, 'front-override').exists).toBe(false)
    expect(card.face.exists()).toBe(true)
  })

  test('the active face gets its own side text', () => {
    const card = Card.mount({
      ...options,
      props: { side: 'back', front_text: 'Q', back_text: 'A' }
    })
    expect(card.face.props('text')).toBe('A')
  })
})

describe('Card — edit-state attrs owned by the card root', () => {
  test('sets data-active/data-dragging/data-loading from image_edit', () => {
    const image_edit = makeFaceEdit({
      active: ref(true),
      dragging: ref(true),
      pending: ref(true)
    })
    const card = Card.mount({
      ...editable_options,
      props: { side: 'front', mode: 'edit', image_edit }
    })
    const root = card.root
    expect(root.attributes('data-active')).toBe('true')
    expect(root.attributes('data-dragging')).toBe('true')
    expect(root.attributes('data-loading')).toBe('true')
  })

  test('omits the edit-state attrs with no image_edit', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'front', mode: 'view' } })
    const root = card.root
    expect(root.attributes('data-active')).toBeUndefined()
    expect(root.attributes('data-dragging')).toBeUndefined()
    expect(root.attributes('data-loading')).toBeUndefined()
  })

  test('mounts the face image layer in edit mode with image_edit on a front/back side', () => {
    const card = Card.mount({
      ...editable_options,
      props: { side: 'back', mode: 'edit', image_edit: makeFaceEdit() }
    })
    expect(SlotProbe.in(card, 'face-image-layer-stub').exists).toBe(true)
  })

  test('does not mount the face image layer without image_edit', () => {
    const card = Card.mount({ ...editable_options, props: { side: 'front', mode: 'edit' } })
    expect(SlotProbe.in(card, 'face-image-layer-stub').exists).toBe(false)
  })

  test('does not mount the face image layer in view mode', () => {
    const card = Card.mount({
      ...editable_options,
      props: { side: 'front', mode: 'view', image_edit: makeFaceEdit() }
    })
    expect(SlotProbe.in(card, 'face-image-layer-stub').exists).toBe(false)
  })

  test('does not mount the face image layer on the cover side', () => {
    const card = Card.mount({
      ...editable_options,
      props: { side: 'cover', mode: 'edit', image_edit: makeFaceEdit() }
    })
    expect(SlotProbe.in(card, 'face-image-layer-stub').exists).toBe(false)
  })

  test('passes corners mode to the layer for a behind layout', () => {
    const card = Card.mount({
      ...editable_options,
      props: {
        side: 'front',
        mode: 'edit',
        image_edit: makeFaceEdit({ has_image: ref(true) }),
        card_attributes: { front: { image_layout: 'behind' }, back: {} }
      }
    })
    const layer = card.face_image_layer
    expect(layer.props('dropzone_mode')).toBe('corners')
    expect(layer.props('region_dropzone')).toBe(false)
  })

  test('passes region mode to the layer for the default (above) layout with an image', () => {
    const card = Card.mount({
      ...editable_options,
      props: { side: 'front', mode: 'edit', image_edit: makeFaceEdit({ has_image: ref(true) }) }
    })
    const layer = card.face_image_layer
    expect(layer.props('dropzone_mode')).toBe('region')
    expect(layer.props('region_dropzone')).toBe(true)
  })
})

describe('Card — cover-image edit layer', () => {
  function makeImageEdit(overrides = {}) {
    return {
      has_image: { value: false },
      dragging: { value: false },
      error_message: { value: '' },
      accept: 'image/*',
      file_input: { value: null },
      root: { value: null },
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

  test('mounts cover-image-layer when image_edit is set on the cover side', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'cover', image_edit: makeImageEdit() }
    })
    expect(card.cover_image_layer.exists()).toBe(true)
  })

  test('passes image_edit to cover-image-layer as edit', () => {
    const image_edit = makeImageEdit()
    const card = Card.mount({ ...options, props: { ...defaults, side: 'cover', image_edit } })
    expect(card.cover_image_layer.props('edit')).toEqual(image_edit)
  })

  test('does not mount cover-image-layer when image_edit is not provided', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'cover' } })
    expect(card.cover_image_layer.exists()).toBe(false)
  })

  test('sets data-dragging on the root from image_edit.dragging', () => {
    const card = Card.mount({
      ...options,
      props: {
        ...defaults,
        side: 'cover',
        image_edit: makeImageEdit({ dragging: { value: true } })
      }
    })
    expect(card.root.attributes('data-dragging')).toBe('true')
  })

  test('omits data-dragging when image_edit.dragging is false', () => {
    const card = Card.mount({
      ...options,
      props: {
        ...defaults,
        side: 'cover',
        image_edit: makeImageEdit({ dragging: { value: false } })
      }
    })
    expect(card.root.attributes('data-dragging')).toBeUndefined()
  })
})

describe('Card — disabled prop', () => {
  test('adds pointer-events-none to the root when disabled', () => {
    const card = Card.mount({ ...options, props: { ...defaults, disabled: true } })
    expect(card.root.classes()).toContain('pointer-events-none')
  })

  test('omits pointer-events-none when not disabled', () => {
    const card = Card.mount({ ...options, props: { ...defaults, disabled: false } })
    expect(card.root.classes()).not.toContain('pointer-events-none')
  })
})

describe('Card — #editor slot wrapper', () => {
  test('renders the card__editor wrapper when an #editor slot is provided', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'front' },
      slots: { editor: '<div data-testid="editor-content">edit</div>' }
    })
    expect(card.editor.exists()).toBe(true)
    expect(SlotProbe.in(card, 'editor-content').exists).toBe(true)
  })

  test('does not render the card__editor wrapper when no #editor slot is provided', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'front' } })
    expect(card.editor.exists()).toBe(false)
  })
})

describe('Card — region-dropzone image slot substitution', () => {
  function mountRegion(props = {}) {
    return Card.mount({
      ...editable_options,
      props: {
        side: 'front',
        mode: 'edit',
        image_edit: makeFaceEdit({
          has_image: ref(true),
          image_url: ref('https://cdn/cards/f.png')
        }),
        ...props
      }
    })
  }

  test('renders image-dropzone in the front face #image slot, passing the card remove_label', () => {
    const card = mountRegion()
    const dropzone = card.image_dropzone
    expect(dropzone.exists()).toBe(true)
    expect(dropzone.props('remove_label')).toBe('Remove image')
    expect(dropzone.props('image')).toBe('https://cdn/cards/f.png')
  })

  test('renders image-dropzone in the back face #image slot', () => {
    const card = mountRegion({ side: 'back' })
    expect(card.image_dropzone.exists()).toBe(true)
  })

  test('does not render the region dropzone when disabled', () => {
    const card = mountRegion({ disabled: true })
    expect(card.image_dropzone.exists()).toBe(false)
  })

  test('does not render the region dropzone for a behind layout', () => {
    const card = mountRegion({ card_attributes: { front: { image_layout: 'behind' }, back: {} } })
    expect(card.image_dropzone.exists()).toBe(false)
  })

  test('region pointerenter plays the hover chime and reaches onPointerEnter', async () => {
    const card = mountRegion()

    await card.image_dropzone.trigger('pointerenter')

    expect(emitSfxMock).toHaveBeenCalledWith('gesture.tick')
    expect(card.wrapper.props('image_edit').onPointerEnter).toHaveBeenCalled()
  })

  test('region browse/remove reach image_edit', async () => {
    const card = mountRegion()
    const image_edit = card.wrapper.props('image_edit')

    card.image_dropzone.vm.$emit('browse')
    card.image_dropzone.vm.$emit('remove')

    expect(image_edit.openPicker).toHaveBeenCalled()
    expect(image_edit.onRemove).toHaveBeenCalled()
  })
})
