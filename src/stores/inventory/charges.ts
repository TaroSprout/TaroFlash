import { grantOp, spendOp, useLedgerStore, type LedgerOp } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'
import type { ItemDeclaration, ItemKey } from '@shared/items'
import { POWER_UP_BY_KEY, type PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

type RoomFor = (item: ItemDeclaration<ItemKey>) => number

export function useCharges(ownedCountOf: OwnedCount, roomFor: RoomFor) {
  const session = useSessionStore()
  const ledger = useLedgerStore()

  function spendCharges(keys: readonly PowerUpKey[], occasion: string): void {
    for (const key of keys) spendOne(key, occasion)
  }

  function spendOne(key: PowerUpKey, occasion: string): void {
    const op = spendOp({ key, occasion })

    enqueueOnce(op, () => ownedCountOf(key))
  }

  function grantItem(key: PowerUpKey, occasion: string): void {
    const op = grantOp({ key, occasion })
    const { item } = POWER_UP_BY_KEY[key]

    enqueueOnce(op, () => roomFor(item))
  }

  function enqueueOnce(op: LedgerOp, headroom: () => number): void {
    if (!session.user?.id) return

    const queued = ledger.ops.some(({ id }) => id === op.id)
    const known = ledger.visible.owned !== undefined

    if (queued || (known && headroom() <= 0)) return

    ledger.enqueue(op)
  }

  return { spendCharges, grantItem }
}
