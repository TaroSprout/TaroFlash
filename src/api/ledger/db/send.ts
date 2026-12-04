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

export type LedgerState = { balance: number; owned: OwnedItems; loadout: LoadoutKeys }

export type LedgerPatch = Partial<LedgerState>

export type LedgerRequest =
  | { kind: 'award'; awards: PaperclipAward[] }
  | { kind: 'buy'; purchases: ShopPurchase[] }
  | { kind: 'spend'; spends: ChargeSpend[] }
  | { kind: 'equip'; keys: LoadoutKeys }

export type LedgerKind = LedgerRequest['kind']

type Purchased = Required<Pick<LedgerState, 'balance' | 'owned'>>

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function parsePurchased(data: unknown, source: string): Purchased {
  if (!isRecord(data)) fail(`${source} returned a malformed result`)

  return { balance: parseBalance(data.balance, source), owned: parseOwned(data.owned, source) }
}

async function sendAwards(awards: PaperclipAward[]): Promise<LedgerPatch> {
  const balance = await callRpc('award_paperclips', { p_awards: awards }, parseBalance)

  return { balance }
}

function sendPurchases(purchases: ShopPurchase[]): Promise<LedgerPatch> {
  return callRpc('buy_items', { p_purchases: purchases }, parsePurchased)
}

async function sendSpends(spends: ChargeSpend[]): Promise<LedgerPatch> {
  const owned = await callRpc('spend_charges', { p_spends: spends }, parseOwned)

  return { owned }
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
