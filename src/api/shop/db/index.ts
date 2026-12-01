import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { SHOP_ITEMS, type ShopItemKey } from '@shared/shop'

export type ShopPurchase = {
  key: ShopItemKey
  occasion: string
  cost: number
}

export type OwnedItems = Partial<Record<ShopItemKey, number>>

export type PurchaseResult = {
  balance: number
  owned: OwnedItems
}

const ITEM_KEY_LIST: readonly string[] = SHOP_ITEMS.map(({ key }) => key)

const ITEM_KEYS: ReadonlySet<string> = new Set(ITEM_KEY_LIST)

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function isItemKey(key: string): key is ShopItemKey {
  return ITEM_KEYS.has(key)
}

function parseBalance(data: unknown, source: string): number {
  if (typeof data === 'number' && Number.isInteger(data)) return data

  fail(`${source} returned a malformed balance`)
}

function parseCount(data: unknown, source: string): number {
  if (typeof data === 'number' && Number.isInteger(data) && data >= 0) return data

  fail(`${source} returned a malformed owned count`)
}

function parseOwned(data: unknown, source: string): OwnedItems {
  if (!isRecord(data)) fail(`${source} returned malformed owned items`)

  const entries = Object.entries(data).flatMap(([key, count]) =>
    isItemKey(key) ? [[key, parseCount(count, source)] as const] : []
  )

  return Object.fromEntries(entries)
}

function parsePurchaseResult(data: unknown, source: string): PurchaseResult {
  if (!isRecord(data)) fail(`${source} returned a malformed result`)

  return { balance: parseBalance(data.balance, source), owned: parseOwned(data.owned, source) }
}

export async function fetchOwnedItems(): Promise<OwnedItems> {
  const { data, error } = await supabase.rpc('get_owned_items')

  if (error) fail(error.message)

  return parseOwned(data, 'get_owned_items')
}

export async function buyItems(purchases: ShopPurchase[]): Promise<PurchaseResult> {
  const { data, error } = await supabase.rpc('buy_items', { p_purchases: purchases })

  if (error) fail(`buy_items failed: ${error.message}`)

  return parsePurchaseResult(data, 'buy_items')
}
