import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'
import { CapabilitiesPage } from '@tests/support/views/admin/sections/capabilities-page/capabilities-page.js'

const mockCapabilities = ref(undefined)
const mockGrants = ref(undefined)
const mockGrantsLoading = ref(false)

vi.mock('@/api/capabilities', () => ({
  useCapabilitiesQuery: () => ({ data: mockCapabilities }),
  useUpdateCapabilityMutation: () => ({ mutate: vi.fn() }),
  useCapabilityGrantsQuery: () => ({ data: mockGrants, isLoading: mockGrantsLoading }),
  useAddCapabilityGrantMutation: () => ({ mutate: vi.fn() }),
  useRemoveCapabilityGrantMutation: () => ({ mutate: vi.fn() })
}))

const CapabilityRowStub = defineComponent({
  name: 'CapabilityRow',
  props: ['item'],
  setup(props) {
    return () => h('div', { 'data-testid': 'capability-row-stub', 'data-item-key': props.item.key })
  }
})

function mountPage() {
  return CapabilitiesPage.mount({
    shallow: true,
    global: { stubs: { CapabilityRow: CapabilityRowStub } }
  })
}

beforeEach(() => {
  mockCapabilities.value = undefined
  mockGrants.value = undefined
  mockGrantsLoading.value = false
})

describe('CapabilitiesPage', () => {
  test('renders no rows while the capabilities query is pending', () => {
    const wrapper = mountPage()
    expect(wrapper.rows).toHaveLength(0)
  })

  test('renders one capability-row per row from useCapabilitiesQuery', () => {
    mockCapabilities.value = {
      capabilities: [
        { key: 'audio_reader', state: 'on' },
        { key: 'other_capability', state: 'off' }
      ]
    }
    const wrapper = mountPage()
    expect(wrapper.rows).toHaveLength(2)
  })

  test('passes each row through to its capability-row', () => {
    mockCapabilities.value = {
      capabilities: [{ key: 'audio_reader', state: 'on' }]
    }
    const wrapper = mountPage()
    expect(wrapper.row.props('item')).toEqual({
      key: 'audio_reader',
      state: 'on'
    })
  })

  test('renders no rows when the capabilities list is empty', () => {
    mockCapabilities.value = { capabilities: [] }
    const wrapper = mountPage()
    expect(wrapper.rows).toHaveLength(0)
  })
})
