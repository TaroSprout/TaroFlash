import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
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

// FaceImageLayer stub — mirrors the real component's defineExpose surface so
// the card's data-active/data-dragging/data-loading + image_controls wiring
// (previously owned by the deleted image-uploader.vue wrapper) can be
// asserted directly on the card root.
const FaceImageLayerStub = defineComponent({
  name: 'FaceImageLayer',
  props: ['card', 'side', 'attributes', 'root', 'disabled'],
  setup(_props, { expose }) {
    expose({
      active: true,
      dragging: true,
      pending: true,
      covered: true,
      region_dropzone: false,
      openPicker: vi.fn(),
      onRemove: vi.fn()
    })
    return () => h('div', { 'data-testid': 'face-image-layer-stub' })
  }
})

function makeRegionDropzoneStub() {
  return defineComponent({
    name: 'FaceImageLayer',
    props: ['card', 'side', 'attributes', 'root', 'disabled'],
    setup(_props, { expose }) {
      expose({
        active: true,
        dragging: false,
        pending: false,
        covered: false,
        region_dropzone: true,
        image_url: 'https://cdn/cards/f.png',
        error_message: '',
        openPicker: vi.fn(),
        onRemove: vi.fn(),
        onDismissError: vi.fn(),
        onRegionPointerEnter: vi.fn(),
        onPointerLeave: vi.fn()
      })
      return () => h('div', { 'data-testid': 'face-image-layer-stub' })
    }
  })
}

const editable = { side: 'front', mode: 'edit', image_editing: true }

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
})

describe('Card — edit-state attrs owned by the card root', () => {
  // Previously set by the deleted image-uploader.vue wrapper; the card root
  // itself now sources data-active/data-dragging/data-loading off the mounted
  // FaceImageLayer's exposed state.

  test('sets data-active/data-dragging/data-loading from the image layer', async () => {
    const card = Card.mount({ ...editable_options, props: editable })
    await card.wrapper.vm.$nextTick()
    const root = card.root
    expect(root.attributes('data-active')).toBe('true')
    expect(root.attributes('data-dragging')).toBe('true')
    expect(root.attributes('data-loading')).toBe('true')
  })

  test('omits the edit-state attrs when the image layer is not mounted (view mode)', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'front', mode: 'view' } })
    const root = card.root
    expect(root.attributes('data-active')).toBeUndefined()
    expect(root.attributes('data-dragging')).toBeUndefined()
    expect(root.attributes('data-loading')).toBeUndefined()
  })

  test('mounts the image layer only in edit mode with image_editing on a front/back side', () => {
    const not_editing = Card.mount({
      ...options,
      props: { ...defaults, side: 'front', mode: 'edit', image_editing: false }
    })
    expect(SlotProbe.in(not_editing, 'face-image-layer-stub').exists).toBe(false)

    const cover_side = Card.mount({
      shallow: true,
      props: { side: 'cover', mode: 'edit', image_editing: true },
      global: {
        stubs: { UiCardFrame: false, CardFace: CardFaceStub, FaceImageLayer: FaceImageLayerStub }
      }
    })
    expect(SlotProbe.in(cover_side, 'face-image-layer-stub').exists).toBe(false)
  })
})

describe('Card — cover-image edit layer', () => {
  // The shared cover_image staging interface (from useCoverImage) — a minimal
  // fake with just the pieces the card root + cover-image-layer read.
  function makeCoverImage(overrides = {}) {
    return {
      has_image: { value: false },
      dragging: { value: false },
      error_message: { value: '' },
      accept: 'image/*',
      file_input: { value: null },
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

  test('passes cover_image to card-cover', () => {
    const cover_image = makeCoverImage()
    const card = Card.mount({ ...options, props: { ...defaults, side: 'cover', cover_image } })
    const coverStub = card.cover
    expect(coverStub.props('cover_image')).toEqual(cover_image)
  })

  test('mounts cover-image-layer when cover_editing + cover_image are set on the cover side', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'cover', cover_editing: true, cover_image: makeCoverImage() }
    })
    expect(card.cover_image_layer.exists()).toBe(true)
  })

  test('does not mount cover-image-layer when cover_editing is false', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'cover', cover_editing: false, cover_image: makeCoverImage() }
    })
    expect(card.cover_image_layer.exists()).toBe(false)
  })

  test('does not mount cover-image-layer when cover_image is not provided', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'cover', cover_editing: true }
    })
    expect(card.cover_image_layer.exists()).toBe(false)
  })

  test('does not mount cover-image-layer on the front/back side, even with cover_editing on', () => {
    const card = Card.mount({
      ...options,
      props: { ...defaults, side: 'front', cover_editing: true, cover_image: makeCoverImage() }
    })
    expect(card.cover_image_layer.exists()).toBe(false)
  })

  test('sets data-dragging on the root from cover_image.dragging', () => {
    const card = Card.mount({
      ...options,
      props: {
        ...defaults,
        side: 'cover',
        cover_editing: true,
        cover_image: makeCoverImage({ dragging: { value: true } })
      }
    })
    expect(card.root.attributes('data-dragging')).toBe('true')
  })

  test('omits data-dragging when cover_image.dragging is false and no image layer is mounted', () => {
    const card = Card.mount({
      ...options,
      props: {
        ...defaults,
        side: 'cover',
        cover_editing: true,
        cover_image: makeCoverImage({ dragging: { value: false } })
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

describe('Card — defineExpose image_controls', () => {
  test('exposes openPicker/onRemove from the mounted image layer', () => {
    const card = Card.mount({ ...editable_options, props: editable })
    expect(card.wrapper.vm.image_controls).not.toBeNull()
    expect(typeof card.wrapper.vm.image_controls.openPicker).toBe('function')
    expect(typeof card.wrapper.vm.image_controls.onRemove).toBe('function')
  })

  test('image_controls is null when no image layer is mounted', () => {
    const card = Card.mount({ ...options, props: { ...defaults, side: 'front', mode: 'view' } })
    expect(card.wrapper.vm.image_controls).toBeNull()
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
  // When the mounted image layer reports region_dropzone, the card fills the
  // face's #image slot with <image-dropzone> instead of the caller's #image
  // slot / the face's default <img> — on both the front and back faces.

  test('renders image-dropzone in the front face #image slot, passing the card remove_label', async () => {
    const card = Card.mount({
      shallow: true,
      props: { side: 'front', mode: 'edit', image_editing: true },
      global: {
        stubs: {
          UiCardFrame: false,
          CardFace: CardFaceStub,
          FaceImageLayer: makeRegionDropzoneStub()
        }
      }
    })
    await card.wrapper.vm.$nextTick()
    const dropzone = card.image_dropzone
    expect(dropzone.exists()).toBe(true)
    expect(dropzone.props('remove_label')).toBe('Remove image')
  })

  test('renders image-dropzone in the back face #image slot, passing the card remove_label', async () => {
    const card = Card.mount({
      shallow: true,
      props: { side: 'back', mode: 'edit', image_editing: true },
      global: {
        stubs: {
          UiCardFrame: false,
          CardFace: CardFaceStub,
          FaceImageLayer: makeRegionDropzoneStub()
        }
      }
    })
    await card.wrapper.vm.$nextTick()
    const dropzone = card.image_dropzone
    expect(dropzone.exists()).toBe(true)
    expect(dropzone.props('remove_label')).toBe('Remove image')
  })
})
