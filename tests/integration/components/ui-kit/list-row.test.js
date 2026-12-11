import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { ListRow } from '@tests/support/components/ui-kit/list-row/list-row.js'

const Host = defineComponent({
  props: ['label'],
  emits: ['press'],
  setup(props, { attrs, emit }) {
    return () => h('section', { ...attrs, onClick: () => emit('press', props.label) })
  }
})

function mountRow(options = {}) {
  return ListRow.mount({
    slots: {
      leading: '<span data-lead>lead</span>',
      default: 'Row label',
      trailing: '<span data-trail>trail</span>'
    },
    ...options
  })
}

describe('UiListRow', () => {
  test('renders a div by default', () => {
    const row = mountRow()

    expect(row.root.element.tagName).toBe('DIV')
  })

  test('renders the element named by as', () => {
    const row = mountRow({ props: { as: 'li' } })

    expect(row.root.element.tagName).toBe('LI')
  })

  test('puts the default slot in the truncating label', () => {
    const row = mountRow()

    expect(row.label.text()).toBe('Row label')
    expect(row.label.classes()).toContain('truncate')
  })

  test('places the leading slot before the label and the trailing slot after it', () => {
    const row = mountRow()

    const order = [...row.root.element.children].map((child) => child.textContent?.trim() ?? '')
    expect(order).toEqual(['lead', 'Row label', 'trail'])
  })

  test('renders a component passed as as, handing it the attrs and listeners', async () => {
    const onPress = vi.fn()
    const row = ListRow.mount({
      props: { as: Host },
      attrs: { label: 'picked', onPress, 'data-key': 'k' },
      slots: { default: 'Row label' }
    })

    expect(row.root.element.tagName).toBe('SECTION')
    expect(row.root.attributes('data-key')).toBe('k')

    await row.root.trigger('click')

    expect(onPress).toHaveBeenCalledWith('picked')
  })

  test('lets a caller replace its test id', () => {
    const row = ListRow.mount({ attrs: { 'data-testid': 'shop-item-row' } })

    expect(row.wrapper.attributes('data-testid')).toBe('shop-item-row')
  })
})
