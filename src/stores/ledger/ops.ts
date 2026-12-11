import type { ChargeSpend, ItemGrant, OwnedItems } from '@/api/inventory'
import type { LedgerBase, LedgerRequest, LedgerState } from '@/api/ledger'
import type { PaperclipAward } from '@/api/rewards'
import type { ShopPurchase } from '@/api/shop'
import type { ItemKey } from '@shared/items'
import type { AwardOp, BuyOp, GrantOp, LedgerKind, LedgerOp, SpendOp } from './op-builders'

type OpOfKind<Kind extends LedgerKind> = Extract<LedgerOp, { kind: Kind }>

type RequestBuilder = (run: readonly LedgerOp[]) => LedgerRequest

export const MAX_BATCH = 100

const REQUESTS: Record<LedgerKind, RequestBuilder> = {
  award: (run) => ({ kind: 'award', awards: ofKind(run, 'award').map(awardPayload) }),
  buy: (run) => ({ kind: 'buy', purchases: ofKind(run, 'buy').map(buyPayload) }),
  spend: (run) => ({ kind: 'spend', spends: ofKind(run, 'spend').map(spendPayload) }),
  grant: (run) => ({ kind: 'grant', grants: ofKind(run, 'grant').map(grantPayload) }),
  equip: (run) => ({ kind: 'equip', keys: ofKind(run, 'equip').at(-1)?.keys ?? [] })
}

export function apply(state: LedgerState, op: LedgerOp): LedgerState {
  switch (op.kind) {
    case 'award':
      return { ...state, balance: state.balance + op.amount }
    case 'buy':
      return { ...state, balance: state.balance - op.cost, owned: adjust(state.owned, op.key, 1) }
    case 'spend':
      return spend(state, op)
    case 'grant':
      return { ...state, owned: adjust(state.owned, op.key, 1) }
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

function grantPayload({ key, occasion }: GrantOp): ItemGrant {
  return { key, occasion }
}
