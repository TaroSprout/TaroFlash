import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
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

import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { DeckHero } from '@tests/support/views/deck/sections/deck-hero/deck-hero'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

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
  return DeckHero.mount({
    shallow: true,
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
    expect(wrapper.exists).toBe(true)
  })

  test('always renders thumbnail + details', () => {
    const wrapper = mount()
    expect(SlotProbe.in(wrapper, 'thumbnail-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'deckdetails-stub').exists).toBe(true)
  })

  test('details and actions-wrap are grouped inside deck-hero__details-wrap', () => {
    const wrapper = mount({ editor: makeEditor() })
    expect(wrapper.details_wrap.exists()).toBe(true)
    expect(SlotProbe.in(wrapper.details_group, 'deckdetails-stub').exists).toBe(true)
    expect(wrapper.details_group.actions_wrap.exists()).toBe(true)
  })

  test('renders the actions panel when not selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: false }) })
    expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(true)
  })

  test('shows default actions when no editor is provided (no selection state)', () => {
    const wrapper = mount()
    expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(true)
  })

  test.each(['side-dock', 'bottom-dock'])(
    'keeps the actions panel mounted in the %s layout while selecting',
    (layout_mode) => {
      const wrapper = mount({ editor: makeEditor({ is_selecting: true }), layout_mode })
      expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(true)
    }
  )

  test('passes isSelecting through to actions while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }) })
    expect(wrapper.actions.props('isSelecting')).toBe(true)
  })

  // ── hideActions prop ──────────────────────────────────────────

  test('hides deck-hero__actions-wrap when hideActions=true', () => {
    const wrapper = mount({ hideActions: true })
    expect(wrapper.actions_wrap.exists()).toBe(false)
  })

  test('shows deck-hero__actions-wrap when hideActions=false (explicit)', () => {
    const wrapper = mount({ editor: makeEditor(), hideActions: false })
    expect(wrapper.actions_wrap.exists()).toBe(true)
  })

  test('shows deck-hero__actions-wrap when hideActions is omitted (default false)', () => {
    const wrapper = mount({ editor: makeEditor() })
    expect(wrapper.actions_wrap.exists()).toBe(true)
  })

  test('hides the actions panel when hideActions=true while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }), hideActions: true })
    expect(wrapper.actions_wrap.exists()).toBe(false)
    expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(false)
  })

  // ── panel selection: exactly one of actions / import-panel ──

  test('renders the import panel and hides actions when shell.mode is import', () => {
    const wrapper = mount({ shell: makeShell('import') })
    expect(SlotProbe.in(wrapper, 'importpanel-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(false)
  })

  test('import mode wins over selection: import panel shown, actions hidden', () => {
    const wrapper = mount({
      editor: makeEditor({ is_selecting: true }),
      shell: makeShell('import')
    })
    expect(SlotProbe.in(wrapper, 'importpanel-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(false)
  })

  test('falls back to default actions when shell.mode is view (no import panel)', () => {
    const wrapper = mount({ shell: makeShell('view') })
    expect(SlotProbe.in(wrapper, 'importpanel-stub').exists).toBe(false)
    expect(SlotProbe.in(wrapper, 'actions-stub').exists).toBe(true)
  })

  describe('import panel by layout mode', () => {
    const displayOf = (wrapper, testid) =>
      getComputedStyle(SlotProbe.in(wrapper, testid).root.element).display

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
