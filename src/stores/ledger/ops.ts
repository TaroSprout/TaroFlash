import { isItemKey, type ChargeSpend, type OwnedItems } from '@/api/inventory'
import type { LedgerBase, LedgerRequest, LedgerState } from '@/api/ledger'
import type { PaperclipAward } from '@/api/rewards'
import type { ShopPurchase } from '@/api/shop'
import { isFiniteNumber, isPlainObject, isString } from '@shared/guards'
import type { ItemKey } from '@shared/items'
import { isPowerUpKey, isSlottedKey, type SlottedKey } from '@shared/powerups'
import { REWARDS, type RewardKey } from '@shared/rewards'

export type AwardOp = { kind: 'award'; id: string } & PaperclipAward

export type BuyOp = { kind: 'buy'; id: string } & ShopPurchase

export type SpendOp = { kind: 'spend'; id: string } & ChargeSpend

export type EquipOp = { kind: 'equip'; id: string; keys: SlottedKey[] }

export type LedgerOp = AwardOp | BuyOp | SpendOp | EquipOp

export type LedgerKind = LedgerOp['kind']

type StoredOp = Record<string, unknown>

type OpParser = (stored: StoredOp) => LedgerOp | undefined

type OpOfKind<Kind extends LedgerKind> = Extract<LedgerOp, { kind: Kind }>

type RequestBuilder = (run: readonly LedgerOp[]) => LedgerRequest

export const MAX_BATCH = 100

const PARSERS: Record<LedgerKind, OpParser> = {
  award: parseAward,
  buy: parseBuy,
  spend: parseSpend,
  equip: parseEquip
}

const REQUESTS: Record<LedgerKind, RequestBuilder> = {
  award: (run) => ({ kind: 'award', awards: ofKind(run, 'award').map(awardPayload) }),
  buy: (run) => ({ kind: 'buy', purchases: ofKind(run, 'buy').map(buyPayload) }),
  spend: (run) => ({ kind: 'spend', spends: ofKind(run, 'spend').map(spendPayload) }),
  equip: (run) => ({ kind: 'equip', keys: ofKind(run, 'equip').at(-1)?.keys ?? [] })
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

export function equipOp(keys: readonly SlottedKey[]): EquipOp {
  const id = `equip:${crypto.randomUUID()}`

  return equipWith(id, keys)
}

function equipWith(id: string, keys: readonly SlottedKey[]): EquipOp {
  return { kind: 'equip', id, keys: [...keys] }
}

export function apply(state: LedgerState, op: LedgerOp): LedgerState {
  switch (op.kind) {
    case 'award':
      return { ...state, balance: state.balance + op.amount }
    case 'buy':
      return { ...state, balance: state.balance - op.cost, owned: adjust(state.owned, op.key, 1) }
    case 'spend':
      return spend(state, op)
    case 'equip':
      return { ...state, loadout: [...op.keys] }
  }
}

function spend(state: LedgerState, op: SpendOp): LedgerState {
  const owned = adjust(state.owned, op.key, -1)
  const spentOut = (state.owned[op.key] ?? 0) > 0 && owned[op.key] === 0

  if (!spentOut) return { ...state, owned }

  return { ...state, owned, loadout: state.loadout.filter((key) => key !== op.key) }
}

function adjust(owned: OwnedItems, key: ItemKey, by: number): OwnedItems {
  const count = Math.max(0, (owned[key] ?? 0) + by)

  return { ...owned, [key]: count }
}

export function fold(base: LedgerState, ops: readonly LedgerOp[]): LedgerState {
  return ops.reduce(apply, base)
}

export function foldLoaded(
  base: LedgerBase,
  foldOps: (state: LedgerState) => LedgerState
): LedgerBase {
  const filled = {
    balance: base.balance ?? 0,
    owned: base.owned ?? {},
    loadout: base.loadout ?? []
  }
  const folded = foldOps(filled)

  return {
    balance: base.balance === undefined ? undefined : folded.balance,
    owned: base.owned === undefined ? undefined : folded.owned,
    loadout: base.loadout === undefined ? undefined : folded.loadout
  }
}

export function nextRun(ops: readonly LedgerOp[]): LedgerOp[] {
  const kind = ops[0]?.kind
  const end = ops.findIndex((op) => op.kind !== kind)
  const run = end === -1 ? ops : ops.slice(0, end)

  return run.slice(0, MAX_BATCH)
}

export function requestOf(run: readonly LedgerOp[]): LedgerRequest | undefined {
  const kind = run[0]?.kind

  if (kind === undefined) return undefined

  return REQUESTS[kind](run)
}

function ofKind<Kind extends LedgerKind>(run: readonly LedgerOp[], kind: Kind): OpOfKind<Kind>[] {
  return run.filter((op): op is OpOfKind<Kind> => op.kind === kind)
}

function awardPayload({ key, occasion, amount }: AwardOp): PaperclipAward {
  return { key, occasion, amount }
}

function buyPayload({ key, occasion, cost }: BuyOp): ShopPurchase {
  return { key, occasion, cost }
}

function spendPayload({ key, occasion }: SpendOp): ChargeSpend {
  return { key, occasion }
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

function isCount(value: unknown, min: number): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= min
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
  if (typeof id !== 'string' || !Array.isArray(keys) || !keys.every(isSlottedKey)) return undefined

  return equipWith(id, keys)
}
