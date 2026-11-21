import type { Component } from 'vue'
import type { SfxRole } from '@/sfx/roles'
import { useOverlay } from './open'
import { focusedOpener } from './opener'
import type { PlacementOption } from './types'
import { throwInDev } from '@/utils/throw-in-dev'

export interface ModalRegistry {}

export type ModalKey = keyof ModalRegistry

export type ModalProps<K extends ModalKey> = ModalRegistry[K] extends { props: infer P } ? P : never

export type ModalResult<K extends ModalKey> = ModalRegistry[K] extends { result: infer R }
  ? R
  : never

export type ModalEntry = {
  load: () => Promise<Component>
  placement: PlacementOption
  open_sfx?: SfxRole
  close_sfx?: SfxRole
}

export type ModalTable = Record<ModalKey, ModalEntry>

type ModalPropsArgs<K extends ModalKey> =
  Record<string, never> extends ModalProps<K> ? [props?: ModalProps<K>] : [props: ModalProps<K>]

let table: Partial<ModalTable> = {}
const loading = new Map<ModalKey, Promise<Component>>()
const loaded = new Map<ModalKey, Component>()

export function installModals(entries: ModalTable) {
  table = entries
  loading.clear()
  loaded.clear()
}

function entryOf(key: ModalKey): ModalEntry {
  const entry = table[key]

  if (!entry) throwInDev(`Modal "${String(key)}" opened before installModals()`)

  return entry as ModalEntry
}

function remember(key: ModalKey, component: Component) {
  loaded.set(key, component)

  return component
}

function forget(key: ModalKey, error: unknown): never {
  loading.delete(key)

  throw error
}

export function preloadModal(key: ModalKey): Promise<Component> {
  const pending = loading.get(key)

  if (pending) return pending

  const load = entryOf(key).load()
  const settled = load.then(
    (component) => remember(key, component),
    (error: unknown) => forget(key, error)
  )

  loading.set(key, settled)
  return settled
}

export function preloadModals(keys: readonly ModalKey[]): Promise<Component[]> {
  const loads = keys.map(preloadModal)

  return Promise.all(loads)
}

function show<K extends ModalKey>(
  key: K,
  component: Component,
  props: ModalProps<K> | undefined,
  opener: () => HTMLElement | undefined
): Promise<ModalResult<K>> {
  const { placement, open_sfx, close_sfx } = entryOf(key)
  const { open } = useOverlay()

  const opened = open<ModalResult<K>>(component, {
    props: (props ?? {}) as Record<string, unknown>,
    placement,
    opener,
    open_sfx,
    close_sfx
  })

  return opened.result
}

export function openModal<K extends ModalKey>(
  key: K,
  ...[props]: ModalPropsArgs<K>
): Promise<ModalResult<K>> {
  const opener = focusedOpener()
  const component = loaded.get(key)

  if (component) return show(key, component, props, opener)

  return preloadModal(key).then((ready) => show(key, ready, props, opener))
}
