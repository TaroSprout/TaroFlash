import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { flushPromises } from '@vue/test-utils'

import { cardEditorKey } from '@/views/deck/composables'
import { CardGridDeleteButton } from '@tests/support/views/deck/sections/card-grid/delete-button/delete-button'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip'

function makeEditor({ onDeleteCardImmediate = vi.fn() } = {}) {
  return { actions: { onDeleteCardImmediate } }
}

function mountDeleteButton({ props = {}, editor } = {}) {
  const ed = editor ?? makeEditor()
  return {
    wrapper: CardGridDeleteButton.mount({
      props: { card_id: 1, ...props },
      global: { provide: { [cardEditorKey]: ed } }
    }),
    editor: ed
  }
}

beforeEach(mountOverlayLayers)

describe('card-grid/delete-button', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  test('renders the delete button', () => {
    const { wrapper } = mountDeleteButton()
    expect(wrapper.button.exists()).toBe(true)
  })

  test('the icon-only tooltip carries the reused item-options delete label', async () => {
    const { wrapper } = mountDeleteButton()
    const button = wrapper.button

    await button.trigger('pointerenter', { pointerType: 'mouse' })
    await flushPromises()

    expect(Tooltip.shown().root.element?.textContent).toBe('Delete')
  })

  test('clicking calls onDeleteCardImmediate with the card id and its positioned grid cell', async () => {
    const editor = makeEditor()
    const grid_item_el = document.createElement('div')
    grid_item_el.setAttribute('data-testid', 'card-grid__item')
    document.body.appendChild(grid_item_el)

    const wrapper = CardGridDeleteButton.mount({
      props: { card_id: 42 },
      attachTo: grid_item_el,
      global: { provide: { [cardEditorKey]: editor } }
    })

    await wrapper.button.trigger('click')
    await flushPromises()

    expect(editor.actions.onDeleteCardImmediate).toHaveBeenCalledWith(42, grid_item_el)

    wrapper.unmount()
    grid_item_el.remove()
  })

  test('sets its own loading state while the delete is in flight, and clears it after', async () => {
    let resolveDelete
    const onDeleteCardImmediate = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve
        })
    )
    const { wrapper } = mountDeleteButton({ editor: makeEditor({ onDeleteCardImmediate }) })
    const button = wrapper.button

    button.trigger('click')
    await flushPromises()
    expect(wrapper.ui_button.props('loading')).toBe(true)

    resolveDelete()
    await flushPromises()
    expect(wrapper.ui_button.props('loading')).toBe(false)
  })
})
