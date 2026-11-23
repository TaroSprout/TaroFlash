import '@/styles/main.css'
import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'

const { sidebar } = vi.hoisted(() => ({ sidebar: { ref: null } }))
vi.mock('@/layout-context/column-width', async (importOriginal) => {
  const actual = await importOriginal()
  const { ref, computed } = await import('vue')
  sidebar.ref = ref(false)
  return {
    ...actual,
    useColumnWidth: () => ({
      width: ref(0),
      atLeast: (token) => computed(() => token === '--column-content-mxl' && sidebar.ref.value)
    })
  }
})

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
  is_desktop = true,
  layout_mode,
  has_sidebar,
  content_width,
  attach
} = {}) {
  layoutAnswer.ref.value = { layout_mode: layout_mode ?? (is_desktop ? 'desktop' : 'side-dock') }
  sidebar.ref.value = has_sidebar ?? layoutAnswer.ref.value.layout_mode === 'desktop'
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
        BulkActions: ChildStub('BulkActions'),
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

  test('renders default actions and hides bulk-actions when not selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: false }) })
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
  })

  test('renders bulk-actions and hides default actions when selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }) })
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
  })

  test('shows default actions when no editor is provided (no selection state)', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
  })

  // ── bulk-actions overlay gated to true desktop ─────────────────

  test('keeps default actions mounted (not swapped) outside the desktop layout while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }), is_desktop: false })
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
  })

  test('passes isSelecting through to actions outside the desktop layout while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }), is_desktop: false })
    const actions = wrapper.findComponent({ name: 'Actions' })
    expect(actions.props('isSelecting')).toBe(true)
  })

  test('mounts bulk-actions overlay only in the desktop layout while selecting', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }), is_desktop: true })
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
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

  test('hides both actions and bulk-actions when hideActions=true', () => {
    const wrapper = mount({ editor: makeEditor({ is_selecting: true }), hideActions: true })
    expect(wrapper.find('[data-testid="deck-hero__actions-wrap"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
  })

  // ── panel selection: exactly one of actions / bulk-actions / import-panel ──

  test('renders the import panel and hides actions when shell.mode is import', () => {
    const wrapper = mount({ shell: makeShell('import') })
    expect(wrapper.find('[data-testid="importpanel-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
  })

  test('import mode wins over bulk-select: import panel shown, bulk-actions hidden', () => {
    const wrapper = mount({
      editor: makeEditor({ is_selecting: true }),
      shell: makeShell('import'),
      is_desktop: true
    })
    expect(wrapper.find('[data-testid="importpanel-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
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

    test.each(['side-dock', 'bottom-dock', 'desktop'])(
      'the import panel is hidden in the %s layout below content-mxl',
      (layout_mode) => {
        const wrapper = mount({
          shell: makeShell('import'),
          layout_mode,
          content_width: 1023,
          attach: true
        })
        expect(displayOf(wrapper, 'importpanel-stub')).toBe('none')
      }
    )

    test.each(['side-dock', 'bottom-dock', 'desktop'])(
      'the import panel shows in the %s layout from content-mxl',
      (layout_mode) => {
        const wrapper = mount({
          shell: makeShell('import'),
          layout_mode,
          content_width: 1024,
          attach: true
        })
        expect(displayOf(wrapper, 'importpanel-stub')).not.toBe('none')
      }
    )
  })

  test.each(['side-dock', 'bottom-dock'])(
    'a %s layout with content at content-mxl gets the sidebar hero while selecting',
    (layout_mode) => {
      const wrapper = mount({
        editor: makeEditor({ is_selecting: true }),
        layout_mode,
        has_sidebar: true
      })
      expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(false)
    }
  )

  test('a desktop layout with content below content-mxl keeps default actions while selecting', () => {
    const wrapper = mount({
      editor: makeEditor({ is_selecting: true }),
      layout_mode: 'desktop',
      has_sidebar: false
    })
    expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
  })

  test.each(['bottom-dock'])(
    'a %s layout keeps default actions while selecting and never mounts bulk-actions',
    (layout_mode) => {
      const wrapper = mount({ editor: makeEditor({ is_selecting: true }), layout_mode })
      expect(wrapper.find('[data-testid="actions-stub"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)
    }
  )

  test('selection swaps to bulk-actions when the content column reaches content-mxl', async () => {
    const wrapper = mount({
      editor: makeEditor({ is_selecting: true }),
      layout_mode: 'side-dock'
    })
    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(false)

    sidebar.ref.value = true
    await nextTick()

    expect(wrapper.find('[data-testid="bulkactions-stub"]').exists()).toBe(true)
  })
})
