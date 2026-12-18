import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'

const FaceEditorStub = defineComponent({
  name: 'FaceEditor',
  inheritAttrs: false,
  props: {
    card: Object,
    side: String,
    card_key: [String, Number],
    card_attributes: Object,
    placeholder: String,
    image_edit: Object
  },
  emits: ['update'],
  setup() {
    return () => h('div', { 'data-testid': 'face-editor-stub' })
  }
})

import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'
import { MobileCardEditorStage } from '@tests/support/views/deck/sections/mobile-editor/editor-stage/editor-stage'

function makeEditor(overrides = {}) {
  return {
    current: ref({ id: 1, client_id: 'c1', front_text: 'Q', back_text: 'A' }),
    side: ref('front'),
    card_attributes: { front: {}, back: {} },
    update: vi.fn(),
    image_edit: { has_image: ref(false), openPicker: vi.fn(), onRemove: vi.fn() },
    ...overrides
  }
}

function mountStage(editor = makeEditor()) {
  return {
    wrapper: MobileCardEditorStage.mount({
      shallow: true,
      global: {
        provide: { [mobileCardEditorKey]: editor },
        stubs: { FaceEditor: FaceEditorStub }
      }
    }),
    editor
  }
}

describe('EditorStage', () => {
  test('renders the stage root', () => {
    const { wrapper } = mountStage()
    expect(wrapper.stage.exists()).toBe(true)
  })

  test('renders the FaceEditor with the editor image_edit when there is a current card', () => {
    const { wrapper, editor } = mountStage()
    const face = wrapper.face_editor
    expect(face.exists()).toBe(true)
    expect(face.props('image_edit')).toEqual(editor.image_edit)
  })

  test('does not render the FaceEditor when there is no current card', () => {
    const { wrapper } = mountStage(makeEditor({ current: ref(null) }))
    expect(wrapper.face_editor.exists()).toBe(false)
  })

  test('forwards side and card_key from the injected editor', () => {
    const { wrapper } = mountStage(makeEditor({ side: ref('back') }))
    const face = wrapper.face_editor
    expect(face.props('side')).toBe('back')
    expect(face.props('card_key')).toBe('c1')
  })

  test('placeholder resolves to the front-placeholder translation on the front side', () => {
    const { wrapper } = mountStage(makeEditor({ side: ref('front') }))
    expect(wrapper.face_editor.props('placeholder')).toBe('Front')
  })

  test('placeholder resolves to the back-placeholder translation on the back side', () => {
    const { wrapper } = mountStage(makeEditor({ side: ref('back') }))
    expect(wrapper.face_editor.props('placeholder')).toBe('Back')
  })

  test('emits through to update() when the FaceEditor emits update', async () => {
    const { wrapper, editor } = mountStage()
    await wrapper.face_editor.vm.$emit('update', 'front', 'new text')
    expect(editor.update).toHaveBeenCalledWith('front', 'new text')
  })
})
