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
import {
  useOverlayStore,
  DEFAULT_CLOSES_ON,
  type DockedPlacement,
  type DockedSide
} from '@/overlay'
import { useLayoutContext } from '@/layout-context'
import type { DockPopover } from '@type/dock'
import { popoverSide, type PopoverSide } from './popover-side'

type NamerKind = 'key' | 'outside'

type DockPopoverOptions = {
  covers_key?: boolean
}

type Namer = {
  id: number
  kind: NamerKind
  names: string[]
  element: HTMLElement
}

type DockPopoverEntry = {
  layer_id: string
  placement: DockedPlacement
  open: (opener?: HTMLElement) => void
  close: () => void
  is_open: () => boolean
}

export type DockPopoverBinding = {
  layer_id: string
  placement: DockedPlacement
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

  onScopeDispose(() => removeNamer(id))
  function sync([current_names, current_element]: [string[], HTMLElement | null]) {
    if (!current_element || current_names.length === 0) return removeNamer(id)

    setNamer({ id, kind, names: current_names, element: current_element })
  }

  watch(() => [names(), toValue(element)] as [string[], HTMLElement | null], sync, {
    immediate: true,
    flush: 'sync'
  })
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

export function useDockPopoverBinding(name: string): ComputedRef<DockPopoverBinding | undefined> {
  return computed(() => {
    const entry = entries.value.get(name)

    if (!entry) return undefined

    return { layer_id: entry.layer_id, placement: entry.placement }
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

function useKeyDockedPlacement(name: string, covers_key: boolean): DockedPlacement {
  const { answer } = useLayoutContext()
  const key_element = useDockKeyElement(name)
  const side = computed(() => popoverSide(answer.value?.layout_mode))

  return {
    kind: 'docked',
    anchor: () => key_element.value ?? undefined,
    side: () => dockedSide(side.value, covers_key)
  }
}

function dockedSide(side: PopoverSide, covers_key: boolean): DockedSide | undefined {
  if (side === 'none') return undefined
  if (side === 'left' && covers_key) return 'over'

  return side
}

export function useDockPopover(
  name: string,
  panel: MaybeRefOrGetter<HTMLElement | null>,
  { covers_key = false }: DockPopoverOptions = {}
): DockPopover {
  const store = useOverlayStore()
  const layer_id = `dock-popover-${name}-${next_popover++}`
  const opener = shallowRef<HTMLElement | null>(null)
  const placement = useKeyDockedPlacement(name, covers_key)

  const is_open = computed(() => !!store.find(layer_id))
  const is_named = computed(() => isDockPopoverNamed(name))
  const is_unnamed = computed(() => is_open.value && !is_named.value)

  onScopeDispose(() => {
    removeEntry(name, entry)
    close()
  })

  function currentOpener(): HTMLElement | undefined {
    const held = opener.value

    if (held && isNamedBy(held, name)) return held

    return namerElement(name) ?? undefined
  }

  function open(from?: HTMLElement) {
    if (from) opener.value = from

    if (is_open.value) return

    const closes_on = new Set(DEFAULT_CLOSES_ON)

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

  const entry: DockPopoverEntry = {
    layer_id,
    placement,
    open,
    close,
    is_open: () => is_open.value
  }

  setEntry(name, entry)

  watch(() => toValue(panel), syncSurface, { flush: 'sync' })
  watch(is_unnamed, checkNaming)

  return { is_open, open: () => open(), close }
}
