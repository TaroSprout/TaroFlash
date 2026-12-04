import { callRpc } from '@/api/rpc'
import {
  parseLoadout,
  parseOwned,
  type ChargeSpend,
  type LoadoutKeys,
  type OwnedItems
} from '@/api/inventory'
import { parseBalance, type PaperclipAward } from '@/api/rewards'
import type { ShopPurchase } from '@/api/shop'
import logger from '@/utils/logger'
import { isPlainObject } from '@shared/guards'

export type LedgerState = { balance: number; owned: OwnedItems; loadout: LoadoutKeys }

export type LedgerPatch = Partial<LedgerState>

export type LedgerRequest =
  | { kind: 'award'; awards: PaperclipAward[] }
  | { kind: 'buy'; purchases: ShopPurchase[] }
  | { kind: 'spend'; spends: ChargeSpend[] }
  | { kind: 'equip'; keys: LoadoutKeys }

type Purchased = Required<Pick<LedgerState, 'balance' | 'owned'>>

type Spent = Required<Pick<LedgerState, 'owned' | 'loadout'>>

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function parsePurchased(data: unknown, source: string): Purchased {
  if (!isPlainObject(data)) fail(`${source} returned a malformed result`)

  return { balance: parseBalance(data.balance, source), owned: parseOwned(data.owned, source) }
}

function parseSpent(data: unknown, source: string): Spent {
  if (!isPlainObject(data)) fail(`${source} returned a malformed result`)

  return { owned: parseOwned(data.owned, source), loadout: parseLoadout(data.loadout, source) }
}

async function sendAwards(awards: PaperclipAward[]): Promise<LedgerPatch> {
  const balance = await callRpc('award_paperclips', { p_awards: awards }, parseBalance)

  return { balance }
}

function sendPurchases(purchases: ShopPurchase[]): Promise<LedgerPatch> {
  return callRpc('buy_items', { p_purchases: purchases }, parsePurchased)
}

function sendSpends(spends: ChargeSpend[]): Promise<LedgerPatch> {
  return callRpc('spend_charges', { p_spends: spends }, parseSpent)
}

async function sendLoadout(keys: LoadoutKeys): Promise<LedgerPatch> {
  const loadout = await callRpc('set_loadout', { p_keys: keys }, parseLoadout)

  return { loadout }
}

export function sendLedgerRun(request: LedgerRequest): Promise<LedgerPatch> {
  switch (request.kind) {
    case 'award':
      return sendAwards(request.awards)
    case 'buy':
      return sendPurchases(request.purchases)
    case 'spend':
      return sendSpends(request.spends)
    case 'equip':
      return sendLoadout(request.keys)
  }
}
