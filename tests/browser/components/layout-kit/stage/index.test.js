import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { setActivePinia, createPinia } from 'pinia'
import { Stage } from '@tests/support/components/layout-kit/stage/stage'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

function stageOptions(props = {}, slots = {}) {
  return {
    props,
    slots: { default: '<div data-testid="stage-content-probe">content</div>', ...slots }
  }
}

const ESCAPE_ANCHORS = [
  'top',
  'bottom',
  'left',
  'right',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right'
]

describe('Stage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('renders the box, surface, and clip layers', () => {
    const stage = Stage.mount(stageOptions())

    expect(stage.root.exists()).toBe(true)
    expect(stage.surface.exists()).toBe(true)
    expect(stage.clip.exists()).toBe(true)
  })

  test('renders the slot content inside stage__content', () => {
    const stage = Stage.mount(stageOptions())

    expect(SlotProbe.in(() => stage.content, 'stage-content-probe').root.exists()).toBe(true)
  })

  test('maps the inset prop to the --stage-inset custom property', () => {
    const stage = Stage.mount(stageOptions({ inset: '12px' }))

    expect(stage.root.attributes('style')).toContain('--stage-inset: 12px')
  })

  test('defaults --stage-inset to 0px when no inset prop is given', () => {
    const stage = Stage.mount(stageOptions())

    expect(stage.root.attributes('style')).toContain('--stage-inset: 0px')
  })

  test('maps the surface_class prop onto the surface layer', () => {
    const stage = Stage.mount(stageOptions({ surface_class: 'stage-test-surface-class' }))

    expect(stage.surface.classes()).toContain('stage-test-surface-class')
  })

  test('renders the box, surface, and clip layers even with an escape slot present', () => {
    const stage = Stage.mount(
      stageOptions({ inset: '12px' }, { escape: '<div data-testid="escape-probe">badge</div>' })
    )

    expect(stage.root.exists()).toBe(true)
    expect(stage.surface.exists()).toBe(true)
    expect(stage.clip.exists()).toBe(true)
    expect(stage.root.attributes('style')).toContain('--stage-inset: 12px')
  })

  test('omits the escape slot when no escape content is provided', () => {
    const stage = Stage.mount(stageOptions())

    expect(stage.escape.exists()).toBe(false)
  })

  test('renders escape content inside stage__escape when the slot is provided', () => {
    const stage = Stage.mount(
      stageOptions({}, { escape: '<div data-testid="escape-probe">badge</div>' })
    )

    expect(SlotProbe.in(() => stage.escape, 'escape-probe').root.exists()).toBe(true)
  })

  test('renders the escape slot after stage__content in DOM order', () => {
    const stage = Stage.mount(
      stageOptions({}, { escape: '<div data-testid="escape-probe">badge</div>' })
    )

    const content = stage.content.element
    const escape = stage.escape.element

    expect(content.compareDocumentPosition(escape) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('defaults the escape anchor to top', () => {
    const stage = Stage.mount(
      stageOptions({}, { escape: '<div data-testid="escape-probe">badge</div>' })
    )

    expect(stage.escape.attributes('data-anchor')).toBe('top')
  })

  test.each(ESCAPE_ANCHORS)('maps the %s escape_anchor to its data-anchor attribute', (anchor) => {
    const stage = Stage.mount(
      stageOptions(
        { escape_anchor: anchor },
        { escape: '<div data-testid="escape-probe">badge</div>' }
      )
    )

    expect(stage.escape.attributes('data-anchor')).toBe(anchor)
  })
})
