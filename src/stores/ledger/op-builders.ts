import { isItemKey, type ChargeSpend, type ItemGrant } from '@/api/inventory'
import type { PaperclipAward } from '@/api/rewards'
import type { ShopPurchase } from '@/api/shop'
import { isCount, isPlainObject, isString } from '@shared/guards'
import { isPowerUpKey, isSlottedKey, type SlottedKey } from '@shared/powerups'
import { REWARDS, type RewardKey } from '@shared/rewards'

export type AwardOp = { kind: 'award'; id: string } & PaperclipAward

export type BuyOp = { kind: 'buy'; id: string } & ShopPurchase

export type SpendOp = { kind: 'spend'; id: string } & ChargeSpend

export type GrantOp = { kind: 'grant'; id: string } & ItemGrant

export type EquipOp = { kind: 'equip'; id: string; keys: SlottedKey[] }

export type LedgerOp = AwardOp | BuyOp | SpendOp | GrantOp | EquipOp

export type LedgerKind = LedgerOp['kind']

type StoredOp = Record<string, unknown>

type OpParser = (stored: StoredOp) => LedgerOp | undefined

const PARSERS: Record<LedgerKind, OpParser> = {
  award: parseAward,
  buy: parseBuy,
  spend: parseSpend,
  grant: parseGrant,
  equip: parseEquip
}

export function awardOp({ key, occasion, amount }: PaperclipAward): AwardOp {
  const id = `award:${JSON.stringify([key, occasion])}`

  return { kind: 'award', id, key, occasion, amount }
}

export function buyOp({ key, occasion, cost }: ShopPurchase): BuyOp {
  return { kind: 'buy', id: `buy:${occasion}`, key, occasion, cost }
}

export function spendOp({ key, occasion }: ChargeSpend): SpendOp {
  const id = `spend:${JSON.stringify([key, occasion])}`

  return { kind: 'spend', id, key, occasion }
}

export function grantOp({ key, occasion }: ItemGrant): GrantOp {
  const id = `grant:${JSON.stringify([key, occasion])}`

  return { kind: 'grant', id, key, occasion }
}

export function equipOp(keys: readonly SlottedKey[]): EquipOp {
  const id = `equip:${crypto.randomUUID()}`

  return equipWith(id, keys)
}

function equipWith(id: string, keys: readonly SlottedKey[]): EquipOp {
  return { kind: 'equip', id, keys: [...keys] }
}

export function parseOp(data: unknown): LedgerOp | undefined {
  if (!isPlainObject(data) || !isLedgerKind(data.kind)) return undefined

  return PARSERS[data.kind](data)
}

function isLedgerKind(kind: unknown): kind is LedgerKind {
  return isString(kind) && Object.hasOwn(PARSERS, kind)
}

function isRewardKey(key: unknown): key is RewardKey {
  return REWARDS.some((reward) => reward.key === key)
}

function parseAward({ key, occasion, amount }: StoredOp): AwardOp | undefined {
  if (!isRewardKey(key) || typeof occasion !== 'string' || !isCount(amount, 1)) return undefined

  return awardOp({ key, occasion, amount })
}

function parseBuy({ key, occasion, cost }: StoredOp): BuyOp | undefined {
  if (typeof key !== 'string' || !isItemKey(key)) return undefined
  if (typeof occasion !== 'string' || !isCount(cost, 0)) return undefined

  return buyOp({ key, occasion, cost })
}

function parseSpend({ key, occasion }: StoredOp): SpendOp | undefined {
  if (!isPowerUpKey(key) || typeof occasion !== 'string') return undefined

  return spendOp({ key, occasion })
}

function parseGrant({ key, occasion }: StoredOp): GrantOp | undefined {
  if (!isPowerUpKey(key) || typeof occasion !== 'string') return undefined

  return grantOp({ key, occasion })
}

function parseEquip({ id, keys }: StoredOp): EquipOp | undefined {
  if (typeof id !== 'string' || !Array.isArray(keys) || !keys.every(isSlottedKey)) return undefined

  return equipWith(id, keys)
}
