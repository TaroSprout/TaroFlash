import { isItemKey, type ChargeSpend, type OwnedItems } from '@/api/inventory'
import type { PaperclipAward } from '@/api/rewards'
import type { ShopPurchase } from '@/api/shop'
import type { ItemKey } from '@shared/items'
import { isPowerUpKey, type PowerUpKey } from '@shared/powerups'
import { REWARDS, type RewardKey } from '@shared/rewards'

export type LedgerState = { balance: number; owned: OwnedItems; loadout: PowerUpKey[] }

export type AwardOp = { kind: 'award'; id: string } & PaperclipAward

export type BuyOp = { kind: 'buy'; id: string } & ShopPurchase

export type SpendOp = { kind: 'spend'; id: string } & ChargeSpend

export type EquipOp = { kind: 'equip'; id: string; keys: PowerUpKey[] }

export type LedgerOp = AwardOp | BuyOp | SpendOp | EquipOp

export type LedgerKind = LedgerOp['kind']

type StoredOp = Record<string, unknown>

type OpParser = (stored: StoredOp) => LedgerOp | undefined

export const MAX_BATCH = 100

const PARSERS: Record<LedgerKind, OpParser> = {
  award: parseAward,
  buy: parseBuy,
  spend: parseSpend,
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

export function equipOp(keys: readonly PowerUpKey[]): EquipOp {
  const id = `equip:${crypto.randomUUID()}`

  return equipWith(id, keys)
}

function equipWith(id: string, keys: readonly PowerUpKey[]): EquipOp {
  return { kind: 'equip', id, keys: [...keys] }
}

export function apply(state: LedgerState, op: LedgerOp): LedgerState {
  switch (op.kind) {
    case 'award':
      return { ...state, balance: state.balance + op.amount }
    case 'buy':
      return { ...state, balance: state.balance - op.cost, owned: adjust(state.owned, op.key, 1) }
    case 'spend':
      return { ...state, owned: adjust(state.owned, op.key, -1) }
    case 'equip':
      return { ...state, loadout: [...op.keys] }
  }
}

function adjust(owned: OwnedItems, key: ItemKey, by: number): OwnedItems {
  const count = Math.max(0, (owned[key] ?? 0) + by)

  return { ...owned, [key]: count }
}

export function fold(base: LedgerState, ops: readonly LedgerOp[]): LedgerState {
  return ops.reduce(apply, base)
}

export function nextRun(ops: readonly LedgerOp[]): LedgerOp[] {
  const kind = ops[0]?.kind
  const end = ops.findIndex((op) => op.kind !== kind)
  const run = end === -1 ? ops : ops.slice(0, end)

  return run.slice(0, MAX_BATCH)
}

export function parseOp(data: unknown): LedgerOp | undefined {
  if (!isStoredOp(data) || !isLedgerKind(data.kind)) return undefined

  return PARSERS[data.kind](data)
}

function isStoredOp(data: unknown): data is StoredOp {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function isLedgerKind(kind: unknown): kind is LedgerKind {
  return typeof kind === 'string' && Object.hasOwn(PARSERS, kind)
}

function isRewardKey(key: unknown): key is RewardKey {
  return REWARDS.some((reward) => reward.key === key)
}

function isCount(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min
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

function parseEquip({ id, keys }: StoredOp): EquipOp | undefined {
  if (typeof id !== 'string' || !Array.isArray(keys) || !keys.every(isPowerUpKey)) return undefined

  return equipWith(id, keys)
}
