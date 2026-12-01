import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import SummaryCardEditor from '@/views/study-session/session-summary/category-page/summary-card-editor.vue'
import { testidEl } from '@tests/helpers/testid-el'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

// ── Stubs ─────────────────────────────────────────────────────────────────────

const StudyCardEditStub = defineComponent({
  name: 'StudyCardEdit',
  props: ['card', 'side'],
  emits: ['update'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'study-card-edit-stub', 'data-side': props.side }, [
        h('button', {
          'data-testid': 'study-card-edit-stub__emit-update',
          onClick: () => emit('update', props.side, 'new text')
        })
      ])
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return {
    id: 1,
    deck_id: 7,
    front_text: 'Front',
    back_text: 'Back',
    state: 'passed',
    ...overrides
  }
}

let summary_editor_side

function mountEditor(props = {}) {
  mockSessionContext({ view: { summary_editor_side } })
  return mount(SummaryCardEditor, {
    props: { card: makeCard(), ...props },
    global: { stubs: { StudyCardEdit: StudyCardEditStub } }
  })
}

function sideOf(wrapper) {
  return testidEl(wrapper, 'study-card-edit-stub').attributes('data-side')
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('SummaryCardEditor', () => {
  beforeEach(() => {
    summary_editor_side = ref('front')
  })

  test('renders the editor root and the card editor for the given card', () => {
    const wrapper = mountEditor({ card: makeCard({ id: 42 }) })
    expect(wrapper.find('[data-testid="session-summary__card-editor"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="study-card-edit-stub"]').exists()).toBe(true)
  })

  test('shows the side the study view holds for the editor', async () => {
    const wrapper = mountEditor()
    expect(sideOf(wrapper)).toBe('front')

    summary_editor_side.value = 'back'
    await nextTick()

    expect(sideOf(wrapper)).toBe('back')
  })

  // ── update forwarding ─────────────────────────────────────────────────────

  test('forwards the child editor update event unchanged', async () => {
    const wrapper = mountEditor()
    await wrapper.find('[data-testid="study-card-edit-stub__emit-update"]').trigger('click')

    expect(wrapper.emitted('update')).toEqual([['front', 'new text']])
  })
})
