import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { ITEMS, type ItemKey } from '@shared/items'
import { isPowerUpKey, LOADOUT_SLOTS, type PowerUpKey } from '@shared/powerups'

export type OwnedItems = Partial<Record<ItemKey, number>>

export type LoadoutKeys = PowerUpKey[]

export type ChargeSpend = { key: PowerUpKey; occasion: string }

const ITEM_KEY_LIST: readonly string[] = ITEMS.map(({ key }) => key)

const ITEM_KEYS: ReadonlySet<string> = new Set(ITEM_KEY_LIST)

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function isItemKey(key: string): key is ItemKey {
  return ITEM_KEYS.has(key)
}

function parseCount(data: unknown, source: string): number {
  if (typeof data === 'number' && Number.isInteger(data) && data >= 0) return data

  fail(`${source} returned a malformed owned count`)
}

export function parseOwned(data: unknown, source: string): OwnedItems {
  if (!isRecord(data)) fail(`${source} returned malformed owned items`)

  const entries = Object.entries(data).flatMap(([key, count]) =>
    isItemKey(key) ? [[key, parseCount(count, source)] as const] : []
  )

  return Object.fromEntries(entries)
}

export async function fetchOwnedItems(): Promise<OwnedItems> {
  const { data, error } = await supabase.rpc('get_owned_items')

  if (error) fail(error.message)

  return parseOwned(data, 'get_owned_items')
}

export function parseLoadout(data: unknown, source: string): LoadoutKeys {
  if (!Array.isArray(data)) fail(`${source} returned a malformed loadout`)

  const keys = data.filter(isPowerUpKey)

  return [...new Set(keys)].slice(0, LOADOUT_SLOTS)
}

export async function fetchLoadout(): Promise<LoadoutKeys> {
  const { data, error } = await supabase.from('loadouts').select('keys').maybeSingle()

  if (error) fail(error.message)

  return parseLoadout(data?.keys ?? [], 'loadouts')
}

export async function setLoadout(keys: LoadoutKeys): Promise<LoadoutKeys> {
  const { data, error } = await supabase.rpc('set_loadout', { p_keys: keys })

  if (error) fail(`set_loadout failed: ${error.message}`)

  return parseLoadout(data, 'set_loadout')
}

export async function spendCharges(spends: ChargeSpend[]): Promise<OwnedItems> {
  const { data, error } = await supabase.rpc('spend_charges', { p_spends: spends })

  if (error) fail(`spend_charges failed: ${error.message}`)

  return parseOwned(data, 'spend_charges')
}
