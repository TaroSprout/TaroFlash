import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, nextTick, shallowRef } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { setKeyboardOpen } from '../../../helpers/keyboard-open-mock'

const { answer } = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return { answer: shallowRef(null) }
})

vi.mock('@/layout-context/context', () => ({ useLayoutContext: () => ({ answer }) }))

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

import { useOverlayStore } from '@/overlay/stack'
import {
  isDockPopoverLive,
  isDockPopoverNamed,
  openDockPopover,
  pressDockPopover,
  useDockKeyElement,
  useDockKeyNames,
  useDockPopover,
  useDockPopoverBinding,
  useDockPopoverOpener
} from '@/composables/dock/popovers'

let scopes
let elements
let next_name = 0

function uniqueName() {
  return `popover-${next_name++}`
}

function inScope(fn) {
  const scope = effectScope()
  scopes.push(scope)
  return { scope, value: scope.run(fn) }
}

function makeElement(parent = document.body) {
  return track(parent.appendChild(document.createElement('button')))
}

function track(element) {
  elements.push(element)
  return element
}

function nameKey(names, element = makeElement()) {
  const element_ref = shallowRef(element)
  const names_ref = shallowRef(names)
  const { scope } = inScope(() => useDockKeyNames(() => names_ref.value, element_ref))
  return { element, element_ref, names_ref, scope }
}

function mountPopover(name, panel = shallowRef(null), options) {
  const { value, scope } = inScope(() => useDockPopover(name, panel, options))
  return { popover: value, scope, panel }
}

async function settleNaming() {
  await new Promise(requestAnimationFrame)
  await nextTick()
}

beforeEach(() => {
  setActivePinia(createPinia())
  scopes = []
  elements = []
  answer.value = { layout_mode: 'bottom-dock' }
  setKeyboardOpen(false)
})

afterEach(() => {
  scopes.forEach((scope) => scope.stop())
  elements.forEach((element) => element.remove())
})

describe('useDockKeyNames', () => {
  test('names a popover while its key element is set', () => {
    const name = uniqueName()

    nameKey([name])

    expect(isDockPopoverNamed(name)).toBe(true)
  })

  test('an unrelated name stays unnamed', () => {
    nameKey([uniqueName()])

    expect(isDockPopoverNamed(uniqueName())).toBe(false)
  })

  test('stops naming once the owning scope is disposed', () => {
    const name = uniqueName()
    const { scope } = nameKey([name])

    scope.stop()

    expect(isDockPopoverNamed(name)).toBe(false)
  })

  test('an empty name list names nothing', () => {
    const name = uniqueName()
    const { names_ref } = nameKey([name])

    names_ref.value = []

    expect(isDockPopoverNamed(name)).toBe(false)
  })

  test('a missing element names nothing', () => {
    const name = uniqueName()
    const { element_ref } = nameKey([name])

    element_ref.value = null

    expect(isDockPopoverNamed(name)).toBe(false)
  })

  test('one key can name several popovers', () => {
    const first = uniqueName()
    const second = uniqueName()

    nameKey([first, second])

    expect(isDockPopoverNamed(first)).toBe(true)
    expect(isDockPopoverNamed(second)).toBe(true)
  })

  test('accepts a getter for the element and follows it', () => {
    const name = uniqueName()
    const element = shallowRef(makeElement())
    inScope(() =>
      useDockKeyNames(
        () => [name],
        () => element.value
      )
    )
    expect(isDockPopoverNamed(name)).toBe(true)

    element.value = null

    expect(isDockPopoverNamed(name)).toBe(false)
  })

  test('renaming a key moves the naming', () => {
    const first = uniqueName()
    const second = uniqueName()
    const { names_ref } = nameKey([first])

    names_ref.value = [second]

    expect(isDockPopoverNamed(first)).toBe(false)
    expect(isDockPopoverNamed(second)).toBe(true)
  })
})

describe('useDockKeyElement', () => {
  test('is null when no key names the popover', () => {
    const { value } = inScope(() => useDockKeyElement(uniqueName()))

    expect(value.value).toBeNull()
  })

  test('is the element of the key naming the popover', () => {
    const name = uniqueName()
    const { element } = nameKey([name])

    const { value } = inScope(() => useDockKeyElement(name))

    expect(value.value).toBe(element)
  })

  test('prefers the most recent live key over an inert one', () => {
    const name = uniqueName()
    const live_host = document.createElement('div')
    document.body.appendChild(live_host)
    elements.push(live_host)
    const inert_host = document.createElement('div')
    inert_host.setAttribute('inert', '')
    document.body.appendChild(inert_host)
    elements.push(inert_host)
    const live = nameKey([name], makeElement(live_host)).element
    nameKey([name], makeElement(inert_host))

    const { value } = inScope(() => useDockKeyElement(name))

    expect(value.value).toBe(live)
  })

  test('falls back to a disconnected key when none is live', () => {
    const name = uniqueName()
    const detached = document.createElement('button')
    nameKey([name], detached)

    const { value } = inScope(() => useDockKeyElement(name))

    expect(value.value).toBe(detached)
  })
})

describe('isDockPopoverLive', () => {
  function inertElement() {
    const host = document.createElement('div')
    host.setAttribute('inert', '')
    document.body.appendChild(host)
    elements.push(host)
    return makeElement(host)
  }

  test('is false when nothing names the popover', () => {
    expect(isDockPopoverLive(uniqueName())).toBe(false)
  })

  test('is true while a connected, non-inert key names it', () => {
    const name = uniqueName()
    nameKey([name])

    expect(isDockPopoverLive(name)).toBe(true)
  })

  test('is false when the only naming key is detached', () => {
    const name = uniqueName()
    nameKey([name], document.createElement('button'))

    expect(isDockPopoverLive(name)).toBe(false)
  })

  test('is false when the only naming key sits inside an inert subtree', () => {
    const name = uniqueName()
    nameKey([name], inertElement())

    expect(isDockPopoverLive(name)).toBe(false)
  })

  test('is true when one of several naming keys is live', () => {
    const name = uniqueName()
    nameKey([name], inertElement())
    nameKey([name])

    expect(isDockPopoverLive(name)).toBe(true)
  })

  test('counts an opener element as naming it', () => {
    const name = uniqueName()
    inScope(() => useDockPopoverOpener(name, shallowRef(makeElement())))

    expect(isDockPopoverLive(name)).toBe(true)
  })
})

describe('useDockPopover', () => {
  test('starts closed', () => {
    const name = uniqueName()
    nameKey([name])

    const { popover } = mountPopover(name)

    expect(popover.is_open.value).toBe(false)
  })

  test('open adds a layer and close removes it', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)

    popover.open()
    expect(popover.is_open.value).toBe(true)
    expect(useOverlayStore().layers).toHaveLength(1)

    popover.close()
    expect(popover.is_open.value).toBe(false)
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('opening twice keeps one layer', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)

    popover.open()
    popover.open()

    expect(useOverlayStore().layers).toHaveLength(1)
  })

  test('the layer is a light layer dismissed by esc, an outside press, or close', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)

    popover.open()

    const [layer] = useOverlayStore().layers
    expect(layer.weight).toBe('light')
    expect([...layer.closes_on].sort((a, b) => a.localeCompare(b))).toEqual([
      'close',
      'esc',
      'outside'
    ])
  })

  test('the layer is anchored to the naming key', () => {
    const name = uniqueName()
    const { element } = nameKey([name])
    const { popover } = mountPopover(name)

    popover.open()

    const [layer] = useOverlayStore().layers
    expect(layer.placement.anchor()).toBe(element)
  })

  test('a bottom dock places the popover on top of its key', () => {
    const name = uniqueName()
    nameKey([name])
    answer.value = { layout_mode: 'bottom-dock' }
    const { popover } = mountPopover(name)

    popover.open()

    const [layer] = useOverlayStore().layers
    expect(layer.placement.kind).toBe('docked')
    expect(layer.placement.side()).toBe('above')
  })

  test('a side dock places the popover to the left of its key', () => {
    const name = uniqueName()
    nameKey([name])
    answer.value = { layout_mode: 'side-dock' }
    const { popover } = mountPopover(name)

    popover.open()

    expect(useOverlayStore().layers[0].placement.side()).toBe('left')
  })

  test.each([
    ['side-dock', false, 'left'],
    ['side-dock', true, 'over'],
    ['bottom-dock', false, 'above'],
    ['bottom-dock', true, 'above'],
    ['desktop', false, undefined],
    ['desktop', true, undefined]
  ])('in %s with covers_key %s the placement side is %s', (layout_mode, covers_key, expected) => {
    const name = uniqueName()
    nameKey([name])
    answer.value = { layout_mode }
    const { popover } = mountPopover(name, undefined, { covers_key })

    popover.open()

    expect(useOverlayStore().layers[0].placement.side()).toBe(expected)
  })

  test('the layer reports the pressed key as its opener', () => {
    const name = uniqueName()
    const { element } = nameKey([name])
    const { popover } = mountPopover(name)
    const second = nameKey([name]).element

    openDockPopover(name, second)
    expect(useOverlayStore().layers[0].opener()).toBe(second)

    popover.close()
    openDockPopover(name, element)
    expect(useOverlayStore().layers[0].opener()).toBe(element)
  })

  test('the opener falls back to the key element when the pressed one stops naming the popover', () => {
    const name = uniqueName()
    const { element } = nameKey([name])
    const pressed = nameKey([name])
    mountPopover(name)

    openDockPopover(name, pressed.element)
    pressed.scope.stop()

    expect(useOverlayStore().layers[0].opener()).toBe(element)
  })

  test('the opener falls back to an outside opener when no key names the popover', () => {
    const name = uniqueName()
    const outside = makeElement()
    inScope(() => useDockPopoverOpener(name, shallowRef(outside)))
    const { popover } = mountPopover(name)

    popover.open()

    expect(useOverlayStore().layers[0].opener()).toBe(outside)
  })

  test('the opener is undefined when nothing names the popover', () => {
    const name = uniqueName()
    const { popover } = mountPopover(name)
    popover.open()

    expect(useOverlayStore().layers[0].opener()).toBeUndefined()
  })

  test('closes when the layer is dismissed from the stack', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()

    useOverlayStore().closeAll()

    expect(popover.is_open.value).toBe(false)
  })

  test('a layer that closes forgets its opener', () => {
    const name = uniqueName()
    const first = nameKey([name]).element
    const last = nameKey([name]).element
    const { popover } = mountPopover(name)
    openDockPopover(name, first)
    popover.close()

    popover.open()

    expect(useOverlayStore().layers[0].opener()).toBe(last)
  })

  test('hands the panel to the layer as its surface', () => {
    const name = uniqueName()
    nameKey([name])
    const panel = shallowRef(makeElement())
    const { popover } = mountPopover(name, panel)

    popover.open()

    expect(useOverlayStore().layers[0].surface).toBe(panel.value)
  })

  test('follows the panel when it is swapped while open', () => {
    const name = uniqueName()
    nameKey([name])
    const panel = shallowRef(makeElement())
    const { popover } = mountPopover(name, panel)
    popover.open()
    const next = makeElement()

    panel.value = next

    expect(useOverlayStore().layers[0].surface).toBe(next)
  })

  test('accepts a getter for the panel and follows it while open', () => {
    const name = uniqueName()
    nameKey([name])
    const panel = shallowRef(makeElement())
    const { popover } = mountPopover(name, () => panel.value)
    popover.open()
    expect(useOverlayStore().layers[0].surface).toBe(panel.value)

    const next = makeElement()
    panel.value = next

    expect(useOverlayStore().layers[0].surface).toBe(next)
  })

  test('disposing the scope closes the layer and unregisters the popover', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover, scope } = mountPopover(name)
    popover.open()

    scope.stop()

    expect(useOverlayStore().layers).toHaveLength(0)
    openDockPopover(name, null)
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('a stale scope disposing does not unregister a newer popover of the same name', () => {
    const name = uniqueName()
    nameKey([name])
    const first = mountPopover(name)
    const second = mountPopover(name)

    first.scope.stop()
    openDockPopover(name, null)

    expect(second.popover.is_open.value).toBe(true)
  })

  test('closes after the next frame once no key names it', async () => {
    const name = uniqueName()
    const { scope } = nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()

    scope.stop()
    await settleNaming()

    expect(popover.is_open.value).toBe(false)
  })

  test('stays open if a key names it again before the frame lands', async () => {
    const name = uniqueName()
    const { scope } = nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()

    scope.stop()
    await nextTick()
    nameKey([name])
    await settleNaming()

    expect(popover.is_open.value).toBe(true)
  })

  test('a bottom-dock popover closes when the keyboard opens and its key unmounts', async () => {
    const name = uniqueName()
    answer.value = { layout_mode: 'bottom-dock' }
    const { scope } = nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()
    expect(popover.is_open.value).toBe(true)

    setKeyboardOpen(true)
    scope.stop()
    await settleNaming()

    expect(popover.is_open.value).toBe(false)
  })

  test('a bottom-dock popover stays open while the keyboard opens and its key remains', async () => {
    const name = uniqueName()
    answer.value = { layout_mode: 'bottom-dock' }
    nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()

    setKeyboardOpen(true)
    await settleNaming()

    expect(popover.is_open.value).toBe(true)
  })

  test('a side-dock popover closes without its key even with the keyboard open', async () => {
    const name = uniqueName()
    answer.value = { layout_mode: 'side-dock' }
    const { scope } = nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()
    setKeyboardOpen(true)

    scope.stop()
    await settleNaming()

    expect(popover.is_open.value).toBe(false)
  })
})

describe('openDockPopover / pressDockPopover', () => {
  test('both ignore a name nobody registered', () => {
    expect(() => openDockPopover(uniqueName(), null)).not.toThrow()
    expect(() => pressDockPopover(uniqueName(), null)).not.toThrow()
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('openDockPopover opens a registered popover', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)

    openDockPopover(name, makeElement())

    expect(popover.is_open.value).toBe(true)
  })

  test('pressDockPopover opens a closed popover', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)

    pressDockPopover(name, null)

    expect(popover.is_open.value).toBe(true)
  })

  test('pressDockPopover closes an open popover', () => {
    const name = uniqueName()
    nameKey([name])
    const { popover } = mountPopover(name)
    popover.open()

    pressDockPopover(name, null)

    expect(popover.is_open.value).toBe(false)
  })
})

describe('useDockPopoverBinding', () => {
  test('is undefined for a name nobody registered', () => {
    const { value: binding } = inScope(() => useDockPopoverBinding(uniqueName()))

    expect(binding.value).toBeUndefined()
  })

  test('carries the layer id and docked placement of the registered popover', () => {
    const name = uniqueName()
    const { element } = nameKey([name])
    const { popover } = mountPopover(name)
    const { value: binding } = inScope(() => useDockPopoverBinding(name))

    popover.open()

    expect(binding.value.layer_id).toBe(useOverlayStore().layers[0].id)
    expect(binding.value.placement.kind).toBe('docked')
    expect(binding.value.placement.anchor()).toBe(element)
  })

  test('is available before the popover opens', () => {
    const name = uniqueName()
    nameKey([name])
    mountPopover(name)

    const { value: binding } = inScope(() => useDockPopoverBinding(name))

    expect(binding.value.layer_id).toBeTypeOf('string')
    expect(useOverlayStore().layers).toHaveLength(0)
  })

  test('its placement side follows the layout mode and is undefined on desktop', () => {
    const name = uniqueName()
    nameKey([name])
    mountPopover(name)
    const { value: binding } = inScope(() => useDockPopoverBinding(name))

    answer.value = { layout_mode: 'side-dock' }
    expect(binding.value.placement.side()).toBe('left')

    answer.value = { layout_mode: 'bottom-dock' }
    expect(binding.value.placement.side()).toBe('above')

    answer.value = { layout_mode: 'desktop' }
    expect(binding.value.placement.side()).toBeUndefined()
  })

  test('is undefined again once the popover scope is disposed', () => {
    const name = uniqueName()
    nameKey([name])
    const { scope } = mountPopover(name)
    const { value: binding } = inScope(() => useDockPopoverBinding(name))

    scope.stop()

    expect(binding.value).toBeUndefined()
  })
})

describe('useDockPopoverOpener', () => {
  test('a click on the element opens the popover', () => {
    const name = uniqueName()
    const element = makeElement()
    inScope(() => useDockPopoverOpener(name, shallowRef(element)))
    const { popover } = mountPopover(name)

    element.click()

    expect(popover.is_open.value).toBe(true)
  })

  test('names the popover so it is not treated as orphaned', () => {
    const name = uniqueName()

    inScope(() => useDockPopoverOpener(name, shallowRef(makeElement())))

    expect(isDockPopoverNamed(name)).toBe(true)
  })

  test('stops opening once the scope is disposed', () => {
    const name = uniqueName()
    const element = makeElement()
    const { scope } = inScope(() => useDockPopoverOpener(name, shallowRef(element)))
    const { popover } = mountPopover(name)

    scope.stop()
    element.click()

    expect(popover.is_open.value).toBe(false)
  })

  test('moves its listener when the element is swapped', () => {
    const name = uniqueName()
    const first = makeElement()
    const second = makeElement()
    const element = shallowRef(first)
    inScope(() => useDockPopoverOpener(name, element))
    const { popover } = mountPopover(name)

    element.value = second
    first.click()
    expect(popover.is_open.value).toBe(false)

    second.click()
    expect(popover.is_open.value).toBe(true)
  })

  test('accepts a getter and moves its listener when the element it returns changes', () => {
    const name = uniqueName()
    const first = makeElement()
    const second = makeElement()
    const element = shallowRef(first)
    inScope(() => useDockPopoverOpener(name, () => element.value))
    const { popover } = mountPopover(name)

    element.value = second
    first.click()
    expect(popover.is_open.value).toBe(false)

    second.click()
    expect(popover.is_open.value).toBe(true)
  })

  test('a getter returning null names nothing until it returns an element', () => {
    const name = uniqueName()
    const element = shallowRef(null)
    inScope(() => useDockPopoverOpener(name, () => element.value))
    expect(isDockPopoverNamed(name)).toBe(false)

    element.value = makeElement()

    expect(isDockPopoverNamed(name)).toBe(true)
  })

  test('tolerates a missing element', () => {
    const name = uniqueName()
    const element = shallowRef(null)

    inScope(() => useDockPopoverOpener(name, element))

    expect(isDockPopoverNamed(name)).toBe(false)
  })
})
