import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { parseOwned, type OwnedItems } from '@/api/inventory'
import type { ShopItemKey } from '@shared/shop'

export type ShopPurchase = {
  key: ShopItemKey
  occasion: string
  cost: number
}

export type PurchaseResult = {
  balance: number
  owned: OwnedItems
}

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function parseBalance(data: unknown, source: string): number {
  if (typeof data === 'number' && Number.isInteger(data)) return data

  fail(`${source} returned a malformed balance`)
}

function parsePurchaseResult(data: unknown, source: string): PurchaseResult {
  if (!isRecord(data)) fail(`${source} returned a malformed result`)

  return { balance: parseBalance(data.balance, source), owned: parseOwned(data.owned, source) }
}

export async function buyItems(purchases: ShopPurchase[]): Promise<PurchaseResult> {
  const { data, error } = await supabase.rpc('buy_items', { p_purchases: purchases })

  if (error) fail(`buy_items failed: ${error.message}`)

  return parsePurchaseResult(data, 'buy_items')
}
