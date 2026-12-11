import { grantOp, spendOp, useLedgerStore, type LedgerOp } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'
import type { PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

export function useCharges(ownedCountOf: OwnedCount) {
  const session = useSessionStore()
  const ledger = useLedgerStore()

  function spendCharges(keys: readonly PowerUpKey[], occasion: string): void {
    for (const key of keys) spendOne(key, occasion)
  }

  function spendOne(key: PowerUpKey, occasion: string): void {
    const known = ledger.visible.owned !== undefined

    if (known && ownedCountOf(key) <= 0) return

    const op = spendOp({ key, occasion })

    enqueueOnce(op)
  }

  function grantItem(key: PowerUpKey, occasion: string): void {
    const op = grantOp({ key, occasion })

    enqueueOnce(op)
  }

  function enqueueOnce(op: LedgerOp): void {
    if (!session.user?.id) return

    const queued = ledger.ops.some(({ id }) => id === op.id)

    if (queued) return

    ledger.enqueue(op)
  }

  return { spendCharges, grantItem }
}
