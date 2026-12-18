import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'
import { MobileCardEditorHeader } from '@tests/support/views/deck/sections/mobile-editor/editor-header/editor-header'

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeEditorContext(overrides = {}) {
  return {
    saving: ref(false),
    current: ref({ id: 1, client_id: 'c1' }),
    image_edit: {
      has_image: ref(false),
      can_upload: ref(true),
      openPicker: vi.fn(),
      onRemove: vi.fn()
    },
    moveCard: vi.fn(),
    deleteCard: vi.fn(),
    ...overrides
  }
}

function mountHeader(context) {
  return MobileCardEditorHeader.mount({
    shallow: true,
    global: { provide: { [mobileCardEditorKey]: context } }
  })
}

beforeEach(() => {
  vi.clearAllMocks()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('EditorHeader', () => {
  test('renders only the menu, no saving indicator, when not saving', () => {
    const wrapper = mountHeader(makeEditorContext({ saving: ref(false) }))
    expect(wrapper.saving.exists()).toBe(false)
    expect(wrapper.menu.exists()).toBe(true)
  })

  test('shows the saving indicator when saving is true', () => {
    const wrapper = mountHeader(makeEditorContext({ saving: ref(true) }))
    expect(wrapper.saving.exists()).toBe(true)
  })

  test('menu options include "add image" when the current face has no image', () => {
    const context = makeEditorContext()
    const wrapper = mountHeader(context)
    const values = wrapper.menu_dropdown.props('options').map((o) => o.value)
    expect(values).toContain('image-add')
  })

  test('menu options include "replace" and "remove" image when the current face has an image', () => {
    const context = makeEditorContext()
    context.image_edit.has_image.value = true
    const wrapper = mountHeader(context)
    const values = wrapper.menu_dropdown.props('options').map((o) => o.value)
    expect(values).toEqual(expect.arrayContaining(['image-add', 'image-remove']))
  })

  test('omits image options entirely when there is no current card', () => {
    const context = makeEditorContext({ current: ref(undefined) })
    const wrapper = mountHeader(context)
    const values = wrapper.menu_dropdown.props('options').map((o) => o.value)
    expect(values).not.toContain('image-add')
    expect(values).not.toContain('image-remove')
  })

  test('omits image options on a card that is not saved yet', () => {
    const context = makeEditorContext()
    context.image_edit.can_upload.value = false
    const wrapper = mountHeader(context)
    const values = wrapper.menu_dropdown.props('options').map((o) => o.value)
    expect(values).not.toContain('image-add')
    expect(values).not.toContain('image-remove')
  })

  test('always includes move and delete options', () => {
    const wrapper = mountHeader(makeEditorContext())
    const values = wrapper.menu_dropdown.props('options').map((o) => o.value)
    expect(values).toEqual(expect.arrayContaining(['move', 'delete']))
  })

  test('selecting "image-add" calls image_edit.openPicker', async () => {
    const context = makeEditorContext()
    const wrapper = mountHeader(context)
    await wrapper.menu_dropdown.vm.$emit('select', { value: 'image-add' })
    expect(context.image_edit.openPicker).toHaveBeenCalled()
  })

  test('selecting "image-remove" calls image_edit.onRemove', async () => {
    const context = makeEditorContext()
    context.image_edit.has_image.value = true
    const wrapper = mountHeader(context)
    await wrapper.menu_dropdown.vm.$emit('select', { value: 'image-remove' })
    expect(context.image_edit.onRemove).toHaveBeenCalled()
  })

  test('selecting "move" calls moveCard', async () => {
    const context = makeEditorContext()
    const wrapper = mountHeader(context)
    await wrapper.menu_dropdown.vm.$emit('select', { value: 'move' })
    expect(context.moveCard).toHaveBeenCalled()
  })

  test('selecting "delete" calls deleteCard', async () => {
    const context = makeEditorContext()
    const wrapper = mountHeader(context)
    await wrapper.menu_dropdown.vm.$emit('select', { value: 'delete' })
    expect(context.deleteCard).toHaveBeenCalled()
  })
})
