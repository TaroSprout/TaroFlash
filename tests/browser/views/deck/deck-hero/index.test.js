import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { ref: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => {
  const actual = await importOriginal()
  const { shallowRef } = await import('vue')
  layoutAnswer.ref = shallowRef(null)
  return { ...actual, useLayoutContext: () => ({ answer: layoutAnswer.ref }) }
})

const ChildStub = (name) =>
  defineComponent({
    name,
    props: ['isSelecting'],
    inheritAttrs: false,
    setup(_p, { attrs }) {
      return () => h('div', { ...attrs, 'data-testid': `${name.toLowerCase()}-stub` })
    }
  })

import DeckHero from '@/views/deck/deck-hero/index.vue'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'

function makeEditor({ is_selecting = false } = {}) {
  return { selection: { is_selecting: ref(is_selecting) } }
}

function makeShell(mode = 'view') {
  return { mode: ref(mode) }
}

let host

afterEach(() => {
  host?.remove()
  host = undefined
})

function mount({
  editor,
  shell,
  hideActions,
  layout_mode = 'side-dock',
  content_width,
  attach
} = {}) {
  layoutAnswer.ref.value = { layout_mode }
  if (attach) {
    host = document.createElement('div')
    host.dataset.layoutMode = layoutAnswer.ref.value.layout_mode
    host.dataset.column = 'content'
    if (content_width !== undefined) host.style.width = `${content_width}px`
    document.body.appendChild(host)
  }
  const props = { deck: { id: 1, title: 'd', card_count: 10 } }
  if (hideActions !== undefined) props.hideActions = hideActions
  const provide = {}
  if (editor !== undefined) provide[cardEditorKey] = editor
  if (shell !== undefined) provide[deckViewShellKey] = shell
  return shallowMount(DeckHero, {
    props,
    attachTo: host,
    global: {
      provide,
      stubs: {
        Thumbnail: ChildStub('Thumbnail'),
        DeckDetails: ChildStub('DeckDetails'),
        Actions: ChildStub('Actions'),
        ImportPanel: ChildStub('ImportPanel')
      }
    }
  })
}

describe('deck-hero/index', () => {
  test('renders the deck-hero root', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="deck-hero"]').exists()).toBe(true)
  })

  test('always renders thumbnail + details', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="thumbnail-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="deckdetails-stub"]').exists()).toBe(true)
  })

  test('details and actions-wrap are grouped inside deck-hero__details-wrap', () => {
    const wrapper = mount({ editor: makeEditor() })
    const detailsWrap = wrapper.find('[data-testid="deck-hero__details-wrap"]')
    expect(detailsWrap.exists()).toBe(true)
    expect(detailsWrap.find('[data-testid="deckdetails-stub"]').exists()).toBe(true)
    expect(detailsWrap.find('[data-testid="deck-hero__actions-wrap"]').exists()).toBe(true)
  })

  test('renders the actions panel when not selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: false }) })
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
  })

  test('shows default actions when no editor is provided (no selection state)', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
  })

  test.each(['side-dock', 'bottom-dock'])(
    'keeps the actions panel mounted in the %s layout while selecting',
    (layout_mode) => {
      const wrapper = mount({ editor: makeEditor({ is_selecting: true }), layout_mode })
      expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
    }
  )

  test('passes isSelecting through to actions while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }) })
    expect(wrapper.findComponent({ name: 'Actions' }).props('isSelecting')).toBe(true)
  })

  // ── hideActions prop ──────────────────────────────────────────

  test('hides deck-hero__actions-wrap when hideActions=true', () => {
    const wrapper = mount({ hideActions: true })
    expect(wrapper.find('[data-testid="deck-hero__actions-wrap"]').exists()).toBe(false)
  })

  test('shows deck-hero__actions-wrap when hideActions=false (explicit)', () => {
    const wrapper = mount({ editor: makeEditor(), hideActions: false })
    expect(wrapper.find('[data-testid="deck-hero__actions-wrap"]').exists()).toBe(true)
  })

  test('shows deck-hero__actions-wrap when hideActions is omitted (default false)', () => {
    const wrapper = mount({ editor: makeEditor() })
    expect(wrapper.find('[data-testid="deck-hero__actions-wrap"]').exists()).toBe(true)
  })

  test('hides the actions panel when hideActions=true while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }), hideActions: true })
    expect(wrapper.find('[data-testid="deck-hero__actions-wrap"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
  })

  // ── panel selection: exactly one of actions / import-panel ──

  test('renders the import panel and hides actions when shell.mode is import', () => {
    const wrapper = mount({ shell: makeShell('import') })
    expect(wrapper.find('[data-testid="importpanel-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
  })

  test('import mode wins over selection: import panel shown, actions hidden', () => {
    const wrapper = mount({
      editor: makeEditor({ is_selecting: true }),
      shell: makeShell('import')
    })
    expect(wrapper.find('[data-testid="importpanel-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
  })

  test('falls back to default actions when shell.mode is view (no import panel)', () => {
    const wrapper = mount({ shell: makeShell('view') })
    expect(wrapper.find('[data-testid="importpanel-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
  })

  describe('import panel by layout mode', () => {
    const displayOf = (wrapper, testid) =>
      getComputedStyle(wrapper.find(`[data-testid="${testid}"]`).element).display

    test.each(['side-dock', 'bottom-dock'])(
      'the import panel is hidden in the %s layout below content-msm',
      (layout_mode) => {
        const wrapper = mount({
          shell: makeShell('import'),
          layout_mode,
          content_width: 719,
          attach: true
        })
        expect(displayOf(wrapper, 'importpanel-stub')).toBe('none')
      }
    )

    test.each(['side-dock', 'bottom-dock'])(
      'the import panel shows in the %s layout from content-msm',
      (layout_mode) => {
        const wrapper = mount({
          shell: makeShell('import'),
          layout_mode,
          content_width: 720,
          attach: true
        })
        expect(displayOf(wrapper, 'importpanel-stub')).toBe('flex')
      }
    )
  })
})
