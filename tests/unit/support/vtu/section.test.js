import { afterEach, describe, expect, test } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Section } from '@tests/support/vtu/section'
import { View } from '@tests/support/vtu/view'

const ITEM = { block: 'item', elements: ['label'] }
const LIST = { block: 'list', elements: ['row', 'count'], dynamic: ['tab-'] }
const OVERLAY = { block: 'overlay', elements: ['body'] }
const PAGE = { block: 'page', elements: ['title'], rootless: true }
const FRAGMENT = { block: 'frag', elements: ['outside'] }

const Fragment = defineComponent({
  name: 'Fragment',
  setup: () => () => [
    h('i', { 'data-testid': 'frag__outside' }, 'out'),
    h('div', { 'data-testid': 'frag' })
  ]
})

class FragmentSection extends Section {
  static map = FRAGMENT
  static component = Fragment
}

const Item = defineComponent({
  name: 'Item',
  props: { label: String },
  setup: (props) => () =>
    h('li', { 'data-testid': 'item' }, [h('span', { 'data-testid': 'item__label' }, props.label)])
})

const List = defineComponent({
  name: 'List',
  props: { labels: { type: Array, default: () => ['a', 'b'] } },
  emits: ['pick'],
  setup(props, { emit }) {
    const count = ref(0)
    return () =>
      h('div', { 'data-testid': 'list' }, [
        h(
          'button',
          {
            'data-testid': 'list__count',
            onClick: () => {
              count.value += 1
              emit('pick', count.value)
            }
          },
          String(count.value)
        ),
        h('button', { 'data-testid': 'list__tab-recent' }, 'recent'),
        h(
          'ul',
          props.labels.map((label) =>
            h('div', { 'data-testid': 'list__row', key: label }, [h(Item, { label })])
          )
        )
      ])
  }
})

class ItemSection extends Section {
  static map = ITEM
  get label() {
    return this.el('label')
  }
}

class ListSection extends Section {
  static map = LIST
  static component = List
  get count() {
    return this.el('count')
  }
  get rows() {
    return this.each('row', ItemSection)
  }
  get items() {
    return this.children(Item, ItemSection)
  }
  tab(name) {
    return this.keyed('tab-', name)
  }
}

class OverlaySection extends Section {
  static map = OVERLAY
  static from_body = true
  get body() {
    return this.el('body')
  }
}

class PageView extends View {
  static map = PAGE
  static component = List
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('Section — element lookup', () => {
  test('el finds block__element inside the root', () => {
    const list = ListSection.mount()
    expect(list.count.text()).toBe('0')
  })

  test('throws on an element name not in the map', () => {
    const list = ListSection.mount()
    expect(() => list.el('cuont')).toThrow('"cuont" is not an element of list')
  })

  test('keyed builds a dynamic testid and throws on an undeclared prefix', () => {
    const list = ListSection.mount()
    expect(list.tab('recent').text()).toBe('recent')
    expect(() => list.keyed('pane-', 'x')).toThrow('"pane-" is not a dynamic element of list')
  })

  test('el on a missing root reports a non-existent wrapper instead of throwing', () => {
    const wrapper = ListSection.mount().wrapper
    const missing = new ItemSection(wrapper, { block: 'nothing' })
    expect(missing.exists).toBe(false)
    expect(missing.label.exists()).toBe(false)
    expect(missing.all('label')).toEqual([])
  })

  test('a block override re-roots the same map', () => {
    const list = ListSection.mount()
    const overridden = new ItemSection(list, { block: 'list' })
    expect(overridden.root.attributes('data-testid')).toBe('list')
  })

  test('index picks one of several matching roots', () => {
    const list = ListSection.mount()
    expect(new ItemSection(list, { index: 1 }).label.text()).toBe('b')
    expect(new ItemSection(list, { index: 5 }).exists).toBe(false)
  })
})

describe('Section — re-render staleness', () => {
  test('a getter held across a re-render reads the new DOM', async () => {
    const list = ListSection.mount()
    const count = () => list.count
    await count().trigger('click')
    expect(list.count.text()).toBe('1')
  })

  test('a child section held across a re-render re-queries its node', async () => {
    const list = ListSection.mount({ props: { labels: ['a', 'b'] } })
    const second = list.rows[1]
    await list.setProps({ labels: ['x', 'y'] })
    await nextTick()
    expect(second.label.text()).toBe('y')
  })
})

describe('Section — collections and components', () => {
  test('each returns one child section per match', () => {
    const list = ListSection.mount({ props: { labels: ['a', 'b', 'c'] } })
    expect(list.rows.map((row) => row.label.text())).toEqual(['a', 'b', 'c'])
  })

  test('child returns the component wrapper', () => {
    const list = ListSection.mount()
    expect(list.child(Item).props('label')).toBe('a')
  })

  test('child wraps the component in its section object when given one', () => {
    const list = ListSection.mount()
    expect(list.child(Item, ItemSection).label.text()).toBe('a')
  })

  test('children returns wrappers, or section objects when given one', () => {
    const list = ListSection.mount()
    expect(list.children(Item).map((item) => item.props('label'))).toEqual(['a', 'b'])
    expect(list.items.map((item) => item.label.text())).toEqual(['a', 'b'])
  })
})

describe('Section — roots', () => {
  test('every returns one section per matching block root', () => {
    const list = ListSection.mount({ props: { labels: ['a', 'b', 'c'] } })
    expect(ItemSection.every(list).map((item) => item.label.text())).toEqual(['a', 'b', 'c'])
  })

  test('outer finds an element rendered beside the block root', () => {
    const frag = FragmentSection.mount()
    expect(frag.outer('outside').text()).toBe('out')
    expect(frag.el('outside').exists()).toBe(false)
  })

  test('from_body reads teleported content outside the mount wrapper', () => {
    const node = document.createElement('div')
    node.innerHTML = '<div data-testid="overlay"><p data-testid="overlay__body">hi</p></div>'
    document.body.appendChild(node)
    const list = ListSection.mount()
    expect(new OverlaySection(list).body.text()).toBe('hi')
  })

  test('a rootless map reads elements straight from its scope', () => {
    const view = PageView.mount()
    expect(view.root).toBe(view.wrapper)
  })

  test('mount exposes emitted on the mounted wrapper', async () => {
    const list = ListSection.mount()
    await list.count.trigger('click')
    expect(list.emitted('pick')).toEqual([[1]])
  })

  test('emitted throws on a section that was not mounted directly', () => {
    const list = ListSection.mount()
    expect(() => list.rows[0].emitted('x')).toThrow('was not mounted through')
  })

  test('a section class with no map throws on construction', () => {
    class Bare extends Section {}
    expect(() => new Bare(null)).toThrow('declares no static map')
  })
})
