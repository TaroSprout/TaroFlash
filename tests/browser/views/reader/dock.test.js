import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import ReaderDock from '@/views/reader/dock.vue'
import ReaderControls from '@/views/reader/controls.vue'
import TranslationBand from '@/views/reader/translation-band.vue'

const hosts = []
const mounted = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  hosts.splice(0).forEach((host) => host.remove())
})

function mountDock(props = {}) {
  const host = document.createElement('div')
  host.style.pointerEvents = 'none'
  document.body.appendChild(host)
  hosts.push(host)

  const wrapper = shallowMount(ReaderDock, {
    props: {
      player: {},
      band: { height: 40, translation: 'hello', capped: true },
      settingsOpen: false,
      scrubberLayout: 'inline',
      ...props
    },
    attachTo: host
  })
  mounted.push(wrapper)
  return wrapper
}

describe('ReaderDock', () => {
  test('hands the pinned band to the translation band', () => {
    const wrapper = mountDock()

    expect(wrapper.findComponent(TranslationBand).props()).toMatchObject({
      height: 40,
      translation: 'hello',
      capped: true
    })
  })

  test('forwards the player, scrubber layout, and settings state to the controls', () => {
    const player = { id: 'player' }
    const wrapper = mountDock({ player, scrubberLayout: 'stacked', settingsOpen: true })

    expect(wrapper.findComponent(ReaderControls).props()).toMatchObject({
      player,
      scrubberLayout: 'stacked',
      settingsOpen: true
    })
  })

  test('relays the controls open-settings and close-settings', async () => {
    const wrapper = mountDock()

    await wrapper.findComponent(ReaderControls).vm.$emit('open-settings')
    await wrapper.findComponent(ReaderControls).vm.$emit('close-settings')

    expect(wrapper.emitted('open-settings')).toHaveLength(1)
    expect(wrapper.emitted('close-settings')).toHaveLength(1)
  })

  test('keeps the controls tappable inside a dock that lets swipes through', () => {
    const wrapper = mountDock()

    const controls = wrapper.find('[data-testid="reader__controls"]').element
    expect(getComputedStyle(controls).pointerEvents).toBe('auto')
  })
})
