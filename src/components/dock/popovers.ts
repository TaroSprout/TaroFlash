import {
  computed,
  nextTick,
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import { useOverlayStore } from '@/overlay'
import { DEFAULT_CLOSES_ON, type Layer, type PlacementOption } from '@/overlay'
import { useLayoutContext } from '@/layout-context'
import { useKeyboardOpen } from '@/composables/ui/keyboard'
import { popoverSide, type PopoverSide } from './popover-side'

type NamerKind = 'key' | 'outside'

type Namer = {
  id: number
  kind: NamerKind
  names: string[]
  element: HTMLElement
}

type DockPopoverEntry = {
  layer_id: string
  open: (opener?: HTMLElement) => void
  close: () => void
  is_open: () => boolean
}

export type DockPopover = {
  is_open: Readonly<Ref<boolean>>
  open: () => void
  close: () => void
}

const namers = shallowRef<Namer[]>([])
const no_entries: ReadonlyMap<string, DockPopoverEntry> = new Map()
const entries = shallowRef(no_entries)

let next_namer = 0
let next_popover = 0

function isOther(namer_id: number) {
  return (namer: Namer) => namer.id !== namer_id
}

function setNamer(namer: Namer) {
  const is_other = isOther(namer.id)
  const rest = namers.value.filter(is_other)

  namers.value = [...rest, namer]
}

function removeNamer(namer_id: number) {
  const is_other = isOther(namer_id)
  const rest = namers.value.filter(is_other)

  if (rest.length !== namers.value.length) namers.value = rest
}

function setEntry(name: string, entry: DockPopoverEntry) {
  const next = new Map(entries.value)

  next.set(name, entry)
  entries.value = next
}

function removeEntry(name: string, entry: DockPopoverEntry) {
  if (entries.value.get(name) !== entry) return

  const next = new Map(entries.value)

  next.delete(name)
  entries.value = next
}

function namersOf(name: string): Namer[] {
  return namers.value.filter(({ names }) => names.includes(name))
}

function namedElements(name: string): HTMLElement[] {
  return namersOf(name).map(({ element }) => element)
}

function namingElements(name: string, kind: NamerKind): HTMLElement[] {
  return namersOf(name)
    .filter((namer) => namer.kind === kind)
    .map(({ element }) => element)
}

function isLive(element: HTMLElement): boolean {
  return element.isConnected && !element.closest('[inert]')
}

function keyElement(name: string): HTMLElement | null {
  const elements = namingElements(name, 'key')
  const live = elements.filter(isLive)

  return live.at(-1) ?? elements.at(-1) ?? null
}

function namerElement(name: string): HTMLElement | null {
  const outside = namingElements(name, 'outside')

  return keyElement(name) ?? outside.at(-1) ?? null
}

function isNamedBy(element: HTMLElement, name: string): boolean {
  const named = namedElements(name)

  return named.includes(element)
}

function useNamer(
  kind: NamerKind,
  names: () => string[],
  element: MaybeRefOrGetter<HTMLElement | null>
) {
  const id = next_namer++

  function sync([current_names, current_element]: [string[], HTMLElement | null]) {
    if (!current_element || current_names.length === 0) return removeNamer(id)

    setNamer({ id, kind, names: current_names, element: current_element })
  }

  watch(() => [names(), toValue(element)] as [string[], HTMLElement | null], sync, {
    immediate: true,
    flush: 'sync'
  })

  onScopeDispose(() => removeNamer(id))
}

export function isDockPopoverNamed(name: string): boolean {
  return namersOf(name).length > 0
}

export function isDockPopoverLive(name: string): boolean {
  return namedElements(name).some(isLive)
}

export function useDockKeyNames(
  names: () => string[],
  element: Readonly<Ref<HTMLElement | null>>
): void {
  useNamer('key', names, element)
}

export function openDockPopover(name: string, opener: HTMLElement | null) {
  entries.value.get(name)?.open(opener ?? undefined)
}

export function pressDockPopover(name: string, opener: HTMLElement | null) {
  const entry = entries.value.get(name)

  if (!entry) return
  if (entry.is_open()) return entry.close()

  entry.open(opener ?? undefined)
}

export function useDockKeyElement(name: string): Readonly<Ref<HTMLElement | null>> {
  return computed(() => keyElement(name))
}

export function useDockPopoverLayer(name: string): ComputedRef<Layer | undefined> {
  const store = useOverlayStore()

  return computed(() => {
    const layer_id = entries.value.get(name)?.layer_id

    return store.find(layer_id)
  })
}

export function useDockPopoverOpener(
  name: string,
  element: MaybeRefOrGetter<HTMLElement | null>
): void {
  useNamer('outside', () => [name], element)

  function onPress(e: Event) {
    openDockPopover(name, e.currentTarget as HTMLElement)
  }

  watch(
    () => toValue(element),
    (current, _, onCleanup) => {
      if (!current) return

      current.addEventListener('click', onPress)
      onCleanup(() => current.removeEventListener('click', onPress))
    },
    { immediate: true, flush: 'sync' }
  )
}

function keyAnchoredPlacement(
  key_element: Readonly<Ref<HTMLElement | null>>,
  side: Readonly<Ref<PopoverSide>>
): PlacementOption {
  return {
    anchor: () => key_element.value ?? undefined,
    side: () => (side.value === 'left' ? 'left' : 'top')
  }
}

export function useDockPopover(
  name: string,
  panel: MaybeRefOrGetter<HTMLElement | null>
): DockPopover {
  const store = useOverlayStore()
  const { answer } = useLayoutContext()
  const { is_open: is_keyboard_open } = useKeyboardOpen()
  const key_element = useDockKeyElement(name)
  const layer_id = `dock-popover-${name}-${next_popover++}`
  const opener = shallowRef<HTMLElement | null>(null)

  const is_open = computed(() => !!store.find(layer_id))
  const side = computed(() => popoverSide(answer.value?.layout_mode))
  const is_named = computed(() => isDockPopoverNamed(name))
  const keeps_without_key = computed(() => side.value === 'above' && is_keyboard_open.value)
  const is_unnamed = computed(() => is_open.value && !is_named.value && !keeps_without_key.value)

  function currentOpener(): HTMLElement | undefined {
    const held = opener.value

    if (held && isNamedBy(held, name)) return held

    return namerElement(name) ?? undefined
  }

  function open(from?: HTMLElement) {
    if (from) opener.value = from

    if (is_open.value) return

    const closes_on = new Set(DEFAULT_CLOSES_ON)

    const placement = keyAnchoredPlacement(key_element, side)

    store.add({
      id: layer_id,
      weight: 'light',
      placement,
      opener: currentOpener,
      closes_on,
      onClose: () => (opener.value = null)
    })
    store.setSurface(layer_id, toValue(panel) ?? undefined)
  }

  function close() {
    store.remove(layer_id, undefined, 'close')
  }

  function closeIfUnnamed() {
    if (is_unnamed.value) close()
  }

  function checkNaming(unnamed: boolean) {
    if (!unnamed) return

    requestAnimationFrame(() => void nextTick(closeIfUnnamed))
  }

  function syncSurface(element: HTMLElement | null) {
    if (is_open.value) store.setSurface(layer_id, element ?? undefined)
  }

  const entry: DockPopoverEntry = { layer_id, open, close, is_open: () => is_open.value }

  setEntry(name, entry)

  onScopeDispose(() => {
    removeEntry(name, entry)
    close()
  })

  watch(() => toValue(panel), syncSurface, { flush: 'sync' })
  watch(is_unnamed, checkNaming)

  return { is_open, open: () => open(), close }
}
