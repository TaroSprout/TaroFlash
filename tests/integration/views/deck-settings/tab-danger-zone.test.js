import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref, useAttrs } from 'vue'
import { TabDangerZone } from '@tests/support/views/deck-settings/sections/tab-danger-zone/tab-danger-zone'
import { deckDangerActionsKey } from '@/composables/deck/danger-actions'

const ButtonStub = defineComponent({
  name: 'UiButton',
  props: { loading: { type: Boolean, default: false } },
  emits: ['press'],
  inheritAttrs: false,
  setup(props, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'button',
        {
          type: 'button',
          ...attrs,
          'data-loading': String(!!props.loading),
          disabled: props.loading,
          onClick: (e) => emit('press', e)
        },
        slots.default?.()
      )
  }
})

function makeTab({ deleting = false, resetting_reviews = false } = {}) {
  const deletingRef = ref(deleting)
  const resettingReviewsRef = ref(resetting_reviews)
  const onDelete = vi.fn()
  const onResetReviews = vi.fn()
  const danger = {
    onDelete,
    onResetReviews,
    deleting: deletingRef,
    resetting_reviews: resettingReviewsRef
  }
  const wrapper = TabDangerZone.mount({
    global: {
      provide: { [deckDangerActionsKey]: danger },
      stubs: { UiButton: ButtonStub },
      mocks: { $t: (k) => k }
    }
  })
  return { wrapper, deletingRef, resettingReviewsRef, onDelete, onResetReviews }
}

describe('TabDangerZone', () => {
  test('renders the danger-zone container with both action buttons', () => {
    const { wrapper } = makeTab()
    expect(wrapper.root.exists()).toBe(true)
    expect(wrapper.delete_button.root.exists()).toBe(true)
    expect(wrapper.reset_button.root.exists()).toBe(true)
  })

  test('invokes onDelete from injected danger actions when delete is clicked', async () => {
    const { wrapper, onDelete } = makeTab()
    await wrapper.delete_button.root.trigger('click')
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  test('invokes onResetReviews when reset is clicked', async () => {
    const { wrapper, onResetReviews } = makeTab()
    await wrapper.reset_button.root.trigger('click')
    expect(onResetReviews).toHaveBeenCalledTimes(1)
  })

  test('reflects deleting ref on the delete button', async () => {
    const { wrapper, deletingRef } = makeTab({ deleting: false })
    const btn = wrapper.delete_button.root
    expect(btn.attributes('data-loading')).toBe('false')
    deletingRef.value = true
    await nextTick()
    expect(btn.attributes('data-loading')).toBe('true')
  })

  test('reflects resetting_reviews ref on the reset button', async () => {
    const { wrapper, resettingReviewsRef } = makeTab({ resetting_reviews: false })
    const btn = wrapper.reset_button.root
    expect(btn.attributes('data-loading')).toBe('false')
    resettingReviewsRef.value = true
    await nextTick()
    expect(btn.attributes('data-loading')).toBe('true')
  })

  test('does not invoke onDelete while loading (button disabled)', async () => {
    const { wrapper, onDelete } = makeTab({ deleting: true })
    await wrapper.delete_button.root.trigger('click')
    expect(onDelete).not.toHaveBeenCalled()
  })

  test('does not invoke onResetReviews while resetting (button disabled)', async () => {
    const { wrapper, onResetReviews } = makeTab({ resetting_reviews: true })
    await wrapper.reset_button.root.trigger('click')
    expect(onResetReviews).not.toHaveBeenCalled()
  })
})
