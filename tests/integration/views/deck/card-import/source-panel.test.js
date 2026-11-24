import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'

const { coarseRef } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { coarseRef: ref(false) }
})

const { wideRef } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { wideRef: ref(false) }
})

vi.mock('@/layout-context/column-width', () => ({
  useColumnWidth: vi.fn(() => ({ atLeast: vi.fn(() => wideRef) }))
}))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => coarseRef
}))

import SourcePanel from '@/views/deck/card-import/source-panel.vue'
import { cardImportKey } from '@/views/deck/composables/card-import'
import { portaledPanelKey } from '@/composables/dock/portaled-panel-key'

const dropped = { file: null }

const DropZoneStub = defineComponent({
  name: 'DropZone',
  props: ['error'],
  emits: ['file', 'dismiss-error'],
  setup(_props, { emit }) {
    return () => [
      h('button', {
        'data-testid': 'drop-zone__file',
        onClick: () => emit('file', dropped.file)
      }),
      h('button', { 'data-testid': 'drop-zone__dismiss', onClick: () => emit('dismiss-error') })
    ]
  }
})

const UiOptionGroupStub = defineComponent({
  name: 'UiOptionGroup',
  props: ['options', 'value'],
  emits: ['update:value'],
  setup(_props, { emit }) {
    return () =>
      h('button', {
        'data-testid': 'card-import-source__choice',
        onClick: () => emit('update:value', 'text')
      })
  }
})

const UiTextareaStub = defineComponent({
  name: 'UiTextarea',
  props: ['value'],
  emits: ['update:value'],
  setup(_props, { emit }) {
    return () =>
      h('button', {
        'data-testid': 'card-import-source__text',
        onClick: () => emit('update:value', 'front,back')
      })
  }
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  emits: ['press'],
  setup(_props, { emit, slots }) {
    return () => h('button', { onClick: () => emit('press') }, slots.default?.())
  }
})

function makeDraft(overrides = {}) {
  return {
    source: ref('file'),
    file_name: ref(null),
    pasted_text: ref(''),
    refusal_message: ref(null),
    skipped: ref([]),
    setSource: vi.fn(),
    loadFile: vi.fn().mockResolvedValue({ ok: false, card_count: 0 }),
    loadText: vi.fn(),
    dismissRefusal: vi.fn(),
    clear: vi.fn(),
    openSkippedLines: vi.fn(),
    ...overrides
  }
}

function mount(draft = makeDraft(), panel = null) {
  const provide = { [cardImportKey]: draft }
  if (panel) provide[portaledPanelKey] = panel

  return shallowMount(SourcePanel, {
    global: {
      provide,
      renderStubDefaultSlot: true,
      stubs: {
        DropZone: DropZoneStub,
        UiOptionGroup: UiOptionGroupStub,
        UiTextarea: UiTextareaStub,
        UiButton: UiButtonStub
      }
    }
  })
}

describe('card-import/source-panel', () => {
  beforeEach(() => {
    coarseRef.value = false
    wideRef.value = false
  })

  describe('text option disabled state', () => {
    test('enabled when the pointer is fine', () => {
      coarseRef.value = false
      const wrapper = mount(makeDraft())
      const options = wrapper.findComponent({ name: 'UiOptionGroup' }).props('options')
      expect(options.find((o) => o.value === 'text').disabled).toBe(false)
    })

    test('disabled when the pointer is coarse', () => {
      coarseRef.value = true
      const wrapper = mount(makeDraft())
      const options = wrapper.findComponent({ name: 'UiOptionGroup' }).props('options')
      expect(options.find((o) => o.value === 'text').disabled).toBe(true)
    })

    test('enabled when the pointer is coarse and the content column is wide', () => {
      coarseRef.value = true
      wideRef.value = true
      const wrapper = mount(makeDraft())
      const options = wrapper.findComponent({ name: 'UiOptionGroup' }).props('options')
      expect(options.find((o) => o.value === 'text').disabled).toBe(false)
    })

    test('disabled when the pointer is coarse and the content column is narrow', () => {
      coarseRef.value = true
      wideRef.value = false
      const wrapper = mount(makeDraft())
      const options = wrapper.findComponent({ name: 'UiOptionGroup' }).props('options')
      expect(options.find((o) => o.value === 'text').disabled).toBe(true)
    })

    test('keeps the textarea when text is chosen on a coarse pointer with a wide column', () => {
      coarseRef.value = true
      wideRef.value = true
      const wrapper = mount(makeDraft({ source: ref('text') }))
      expect(wrapper.find('[data-testid="card-import-source__text"]').exists()).toBe(true)
    })

    test('shows the drop-zone, not the textarea, when text is chosen but typing is unavailable', () => {
      coarseRef.value = true
      const wrapper = mount(makeDraft({ source: ref('text') }))
      expect(wrapper.find('[data-testid="card-import-source__text"]').exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'DropZone' }).exists()).toBe(true)
    })
  })

  describe('leaving the text source when typing is unavailable', () => {
    test('switches to file on mount when text is active and typing is unavailable', () => {
      coarseRef.value = true
      const draft = makeDraft({ source: ref('text') })
      mount(draft)
      expect(draft.setSource).toHaveBeenCalledWith('file')
    })

    test('switches to file when typing becomes unavailable after mount', async () => {
      const draft = makeDraft({ source: ref('text') })
      mount(draft)
      expect(draft.setSource).not.toHaveBeenCalled()

      coarseRef.value = true
      await flushPromises()

      expect(draft.setSource).toHaveBeenCalledWith('file')
    })

    test('leaves the source alone when typing is available', () => {
      coarseRef.value = false
      const draft = makeDraft({ source: ref('text') })
      mount(draft)
      expect(draft.setSource).not.toHaveBeenCalled()
    })

    test('leaves the source alone when it is already file', () => {
      coarseRef.value = true
      const draft = makeDraft({ source: ref('file') })
      mount(draft)
      expect(draft.setSource).not.toHaveBeenCalled()
    })
  })

  test('shows the drop-zone when source is file and no file is loaded', () => {
    const wrapper = mount(makeDraft({ source: ref('file'), file_name: ref(null) }))
    expect(wrapper.findComponent({ name: 'DropZone' }).exists()).toBe(true)
    expect(wrapper.find('[data-testid="card-import-source__file-chip"]').exists()).toBe(false)
  })

  test('shows the file chip instead of the drop-zone once a file is loaded', () => {
    const wrapper = mount(makeDraft({ source: ref('file'), file_name: ref('cards.csv') }))
    expect(wrapper.find('[data-testid="card-import-source__file-chip"]').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'DropZone' }).exists()).toBe(false)
    expect(wrapper.find('[data-testid="card-import-source__file-chip"]').text()).toContain(
      'cards.csv'
    )
  })

  test('shows the paste textarea when source is text', () => {
    const wrapper = mount(makeDraft({ source: ref('text') }))
    expect(wrapper.find('[data-testid="card-import-source__text"]').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'DropZone' }).exists()).toBe(false)
  })

  test('clicking clear-file calls draft.clear', async () => {
    const draft = makeDraft({ source: ref('file'), file_name: ref('cards.csv') })
    const wrapper = mount(draft)
    await wrapper.find('[data-testid="card-import-source__clear-file"]').trigger('click')
    expect(draft.clear).toHaveBeenCalledOnce()
  })

  test('drop-zone file event calls draft.loadFile', async () => {
    const draft = makeDraft({ source: ref('file'), file_name: ref(null) })
    const wrapper = mount(draft)
    const file = new File(['a,b'], 'cards.csv', { type: 'text/csv' })
    dropped.file = file
    await wrapper.find('[data-testid="drop-zone__file"]').trigger('click')
    expect(draft.loadFile).toHaveBeenCalledWith(file)
  })

  test('drop-zone dismiss-error event calls draft.dismissRefusal', async () => {
    const draft = makeDraft({ source: ref('file'), file_name: ref(null) })
    const wrapper = mount(draft)
    await wrapper.find('[data-testid="drop-zone__dismiss"]').trigger('click')
    expect(draft.dismissRefusal).toHaveBeenCalledOnce()
  })

  test('the source choice group calls draft.setSource on update', async () => {
    const draft = makeDraft()
    const wrapper = mount(draft)
    await wrapper.find('[data-testid="card-import-source__choice"]').trigger('click')
    expect(draft.setSource).toHaveBeenCalledWith('text')
  })

  test('typing in the textarea calls draft.loadText with the new value', async () => {
    const draft = makeDraft({ source: ref('text') })
    const wrapper = mount(draft)
    await wrapper.find('[data-testid="card-import-source__text"]').trigger('click')
    expect(draft.loadText).toHaveBeenCalledWith('front,back')
  })

  test('does not show the skipped-lines button when nothing was skipped', () => {
    const wrapper = mount(makeDraft({ skipped: ref([]) }))
    expect(wrapper.find('[data-testid="card-import-source__skipped-notice"]').exists()).toBe(false)
  })

  test('shows the skipped-lines button when lines were skipped, and clicking opens them', async () => {
    const draft = makeDraft({ skipped: ref([{ line: 1, text: 'bad' }]) })
    const wrapper = mount(draft)
    const button = wrapper.find('[data-testid="card-import-source__skipped-notice"]')
    expect(button.exists()).toBe(true)
    await button.trigger('click')
    expect(draft.openSkippedLines).toHaveBeenCalledOnce()
  })

  describe('closing the popover when the file folds', () => {
    const file = () => new File(['a,b'], 'cards.csv', { type: 'text/csv' })

    async function dropFile(outcome, panel = { close: vi.fn() }) {
      const draft = makeDraft({ loadFile: vi.fn().mockResolvedValue(outcome) })
      const wrapper = mount(draft, panel)
      dropped.file = file()
      await wrapper.find('[data-testid="drop-zone__file"]').trigger('click')
      await flushPromises()
      return panel
    }

    test('closes once the file loads with cards', async () => {
      const panel = await dropFile({ ok: true, card_count: 3 })
      expect(panel.close).toHaveBeenCalledOnce()
    })

    test('stays open when the file was refused', async () => {
      const panel = await dropFile({ ok: false, card_count: 0 })
      expect(panel.close).not.toHaveBeenCalled()
    })

    test('loads the file without error when no popover wraps it', async () => {
      const draft = makeDraft({ loadFile: vi.fn().mockResolvedValue({ ok: true, card_count: 2 }) })
      const wrapper = mount(draft)
      dropped.file = file()
      await wrapper.find('[data-testid="drop-zone__file"]').trigger('click')
      await flushPromises()
      expect(draft.loadFile).toHaveBeenCalledOnce()
    })
  })
})
