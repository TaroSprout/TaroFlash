import { spendOp, useLedgerStore } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'
import type { PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

export function useCharges(ownedCountOf: OwnedCount) {
  const session = useSessionStore()
  const ledger = useLedgerStore()

  function spendCharges(keys: readonly PowerUpKey[], occasion: string): void {
    if (!session.user?.id) return

    for (const key of keys) spendOne(key, occasion)
  }

  function spendOne(key: PowerUpKey, occasion: string): void {
    const op = spendOp({ key, occasion })
    const queued = ledger.ops.some(({ id }) => id === op.id)
    const known = ledger.visible.owned !== undefined

    if (queued || (known && ownedCountOf(op.key) <= 0)) return

    ledger.enqueue(op)
  }

  return { spendCharges }
}
