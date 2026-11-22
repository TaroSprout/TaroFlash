import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'

const { mockUseReaderDock } = vi.hoisted(() => ({ mockUseReaderDock: vi.fn() }))

vi.mock('@/views/reader/composables/reader-dock', () => ({
  READER_SETTINGS_POPOVER: 'reader-settings',
  useReaderDock: mockUseReaderDock
}))

import ReaderDock from '@/views/reader/dock.vue'

const hosts = []
const mounted = []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  hosts.splice(0).forEach((host) => host.remove())
  mockUseReaderDock.mockClear()
})

const ControlsStub = defineComponent({
  props: ['player', 'scrubberLayout', 'settingsOpen'],
  emits: ['open-settings', 'close-settings'],
  setup(_props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'controls-stub' }, [
        h('button', {
          'data-testid': 'controls-stub__open',
          onClick: () => emit('open-settings')
        }),
        h('button', {
          'data-testid': 'controls-stub__close',
          onClick: () => emit('close-settings')
        })
      ])
  }
})

const ScrubberStub = defineComponent({
  props: ['player', 'layout'],
  setup() {
    return () => h('div', { 'data-testid': 'scrubber-stub' })
  }
})

const BandStub = defineComponent({
  props: ['height', 'translation', 'capped'],
  setup() {
    return () => h('div', { 'data-testid': 'band-stub' })
  }
})

const SettingsStub = defineComponent({
  props: ['player', 'show_header'],
  setup() {
    return () => h('div', { 'data-testid': 'settings-stub' })
  }
})

const PanelStub = defineComponent({
  props: ['name'],
  setup(props, { slots }) {
    return () =>
      h('div', { 'data-testid': 'panel-stub', 'data-name': props.name }, slots.default?.())
  }
})

function makePlayer() {
  return { is_playing: ref(false) }
}

function mountDock(props = {}) {
  const host = document.createElement('div')
  host.style.pointerEvents = 'none'
  document.body.appendChild(host)
  hosts.push(host)

  const wrapper = mount(ReaderDock, {
    props: {
      player: makePlayer(),
      band: { height: 40, translation: 'hello', capped: true },
      settingsOpen: false,
      scrubberLayout: 'inline',
      controls: 'full',
      ...props
    },
    attachTo: host,
    global: {
      stubs: {
        ReaderControls: ControlsStub,
        Scrubber: ScrubberStub,
        TranslationBand: BandStub,
        ReaderSettings: SettingsStub,
        PortaledPanel: PanelStub
      }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

describe('ReaderDock', () => {
  test('hands the pinned band to the translation band', () => {
    const wrapper = mountDock()

    expect(wrapper.findComponent(BandStub).props()).toMatchObject({
      height: 40,
      translation: 'hello',
      capped: true
    })
  })

  test('forwards the player, scrubber layout, and settings state to the controls', () => {
    const player = makePlayer()
    const wrapper = mountDock({ player, scrubberLayout: 'stacked', settingsOpen: true })

    expect(wrapper.findComponent(ControlsStub).props()).toMatchObject({
      player,
      scrubberLayout: 'stacked',
      settingsOpen: true
    })
  })

  test('relays the controls open-settings and close-settings', async () => {
    const wrapper = mountDock()

    await wrapper.find('[data-testid="controls-stub__open"]').trigger('click')
    await wrapper.find('[data-testid="controls-stub__close"]').trigger('click')

    expect(wrapper.emitted('open-settings')).toHaveLength(1)
    expect(wrapper.emitted('close-settings')).toHaveLength(1)
  })

  test('keeps the controls tappable inside a dock that lets swipes through', () => {
    const wrapper = mountDock()

    const controls = wrapper.find('[data-testid="reader__controls"]').element
    expect(getComputedStyle(controls).pointerEvents).toBe('auto')
  })

  test('declares the reader dock for the player', () => {
    const player = makePlayer()
    mountDock({ player })

    expect(mockUseReaderDock).toHaveBeenCalledWith(player)
  })

  test('in side-dock mode it renders the scrubber alone, without the controls row', () => {
    const wrapper = mountDock({ controls: 'scrubber', scrubberLayout: 'stacked' })

    expect(wrapper.findComponent(ScrubberStub).props('layout')).toBe('stacked')
    expect(wrapper.find('[data-testid="controls-stub"]').exists()).toBe(false)
  })

  test('with the full controls it renders no standalone scrubber', () => {
    const wrapper = mountDock({ controls: 'full' })

    expect(wrapper.find('[data-testid="scrubber-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="controls-stub"]').exists()).toBe(true)
  })

  test('hosts the display settings in the reader-settings portaled panel, without its header', () => {
    const player = makePlayer()
    const wrapper = mountDock({ player })

    const panel = wrapper.find('[data-testid="panel-stub"]')
    expect(panel.attributes('data-name')).toBe('reader-settings')
    expect(panel.find('[data-testid="reader-dock__settings"]').exists()).toBe(true)
    expect(wrapper.findComponent(SettingsStub).props()).toMatchObject({
      player,
      show_header: false
    })
  })
})
