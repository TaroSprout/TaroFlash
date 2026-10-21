import '@/styles/main.css'
import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import TranslationBand from '@/views/reader/translation-band.vue'

function mountBand(props = {}) {
  return mount(TranslationBand, {
    props: { height: 80, translation: null, ...props },
    attachTo: document.body
  })
}

describe('TranslationBand', () => {
  test('renders the translation text', () => {
    const wrapper = mountBand({ translation: 'hello world' })

    expect(wrapper.find('[data-testid="reader-band__scroll"]').text()).toBe('hello world')
  })

  test('takes the height reserved for it', () => {
    const wrapper = mountBand({ height: 42 })

    expect(wrapper.find('[data-testid="reader-band"]').element.style.height).toBe('42px')
  })
})
