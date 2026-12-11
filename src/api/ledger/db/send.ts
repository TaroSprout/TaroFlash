import { callRpc } from '@/api/rpc'
import {
  parseLoadout,
  parseOwned,
  type ChargeSpend,
  type ItemGrant,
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
  | { kind: 'grant'; grants: ItemGrant[] }
  | { kind: 'equip'; keys: LoadoutKeys }

type LedgerField = keyof LedgerState

type Parse<Result> = (data: unknown, source: string) => Result

const FIELD_PARSERS: { [Field in LedgerField]: Parse<LedgerState[Field]> } = {
  balance: parseBalance,
  owned: parseOwned,
  loadout: parseLoadout
}

const parseAwarded = parseField('balance')
const parsePurchased = parseFields('balance', 'owned')
const parseSpent = parseFields('owned', 'loadout')
const parseEquipped = parseField('loadout')
const parseGranted = parseField('owned')

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function parseField(field: LedgerField): Parse<LedgerPatch> {
  return (data, source) => ({ [field]: FIELD_PARSERS[field](data, source) })
}

function parseFields(...fields: LedgerField[]): Parse<LedgerPatch> {
  return (data, source) => {
    if (!isPlainObject(data)) fail(`${source} returned a malformed result`)

    const entries = fields.map((field) => [field, FIELD_PARSERS[field](data[field], source)])

    return Object.fromEntries(entries)
  }
}

export function sendLedgerRun(request: LedgerRequest): Promise<LedgerPatch> {
  switch (request.kind) {
    case 'award':
      return callRpc('award_paperclips', { p_awards: request.awards }, parseAwarded)
    case 'buy':
      return callRpc('buy_items', { p_purchases: request.purchases }, parsePurchased)
    case 'spend':
      return callRpc('spend_charges', { p_spends: request.spends }, parseSpent)
    case 'grant':
      return callRpc('grant_items', { p_grants: request.grants }, parseGranted)
    case 'equip':
      return callRpc('set_loadout', { p_keys: request.keys }, parseEquipped)
  }
}
