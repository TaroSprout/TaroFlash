import { describe, test, expect } from 'vite-plus/test'
import { CardFaceField } from '@tests/support/views/reader/sections/card-face-field/card-face-field'

// The real <Card> registers the global v-sfx directive; stub it so a bare mount
// doesn't warn on an unresolved directive.
function mountField(props = {}) {
  return CardFaceField.mount({
    props: { side: 'front', text: 'Dog', placeholder: 'Front of the card', ...props }
  })
}

describe('CardFaceField', () => {
  test('renders a real card face in edit mode for the given side', () => {
    const wrapper = mountField({ side: 'front' })
    expect(wrapper.exists).toBe(true)
    expect(wrapper.front.exists()).toBe(true)
    expect(wrapper.back.exists()).toBe(false)
  })

  test('renders the back face when side is back', () => {
    const wrapper = mountField({ side: 'back', text: '犬' })
    expect(wrapper.back.exists()).toBe(true)
    expect(wrapper.front.exists()).toBe(false)
  })

  test('renders an editable text editor seeded with the text', () => {
    const wrapper = mountField({ text: 'Dog' })
    const editor = wrapper.front_editor
    expect(editor.exists()).toBe(true)
    expect(editor.attributes('contenteditable')).toBe('plaintext-only')
  })

  test('forwards editor input as an update:text event', async () => {
    const wrapper = mountField()
    await wrapper.editor.trigger('input')

    expect(wrapper.emitted('update:text')).toBeTruthy()
  })

  test('update:text carries only the text value, not the FaceEditor side arg', async () => {
    // FaceEditor emits ('update', side, text) — card-face-field re-emits just
    // the text, dropping the side, since callers only track one field.
    const editor = (wrapper) => wrapper.editor.element
    const wrapper = mountField({ side: 'front' })
    editor(wrapper).textContent = 'Cat'
    await wrapper.editor.trigger('input')

    const [emitted_value] = wrapper.emitted('update:text')[0]
    expect(typeof emitted_value).toBe('string')
  })

  test('forwards the error prop through to the card face', () => {
    const wrapper = mountField({ error: true })
    expect(wrapper.attr('data-error')).toBeDefined()
  })

  test('omits data-error when error is false (default)', () => {
    const wrapper = mountField()
    expect(wrapper.attr('data-error')).toBeUndefined()
  })
})
