import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, reactive } from 'vue'
import { deckEditorKey } from '@/composables/deck/editor'
import { motionStoreStub } from '@tests/fixtures/motion'
import { TabReviewPacing } from '@tests/support/views/deck-settings/sections/tab-review-pacing/tab-review-pacing'
import { slotStub } from '@tests/helpers/slot-stub'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const DeckSaveButtonStub = defineComponent({
  name: 'DeckSaveButton',
  setup: () => slotStub('deck-save-button-stub')
})

function makeWrapper() {
  const draft = reactive({ study_config: { shuffle: false, starting_side: 'front' } })

  return TabReviewPacing.mount({
    global: {
      provide: { [deckEditorKey]: { draft } },
      stubs: { DeckSaveButton: DeckSaveButtonStub },
      mocks: { $t: (k) => k }
    }
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('TabReviewPacing', () => {
  test('renders the general section', () => {
    const wrapper = makeWrapper()

    expect(wrapper.general_section.exists()).toBe(true)
  })

  test('renders the save button', () => {
    const wrapper = makeWrapper()

    expect(SlotProbe.in(wrapper, 'deck-save-button-stub').root.exists()).toBe(true)
  })

  test('renders nothing beside the general section and the save button', () => {
    const wrapper = makeWrapper()

    expect(wrapper.root.element.children).toHaveLength(2)
  })
})
