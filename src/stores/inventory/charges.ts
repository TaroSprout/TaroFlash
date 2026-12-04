import { spendOp, useLedgerStore } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'
import type { PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

type SpentOut = (key: PowerUpKey) => void

export function useCharges(ownedCountOf: OwnedCount, spentOut: SpentOut) {
  const session = useSessionStore()
  const ledger = useLedgerStore()

  function spendCharges(keys: readonly PowerUpKey[], occasion: string): void {
    if (!session.user?.id) return

    for (const key of keys) spendOne(key, occasion)
  }

  function spendOne(key: PowerUpKey, occasion: string): void {
    const op = spendOp({ key, occasion })
    const queued = ledger.ops.some(({ id }) => id === op.id)
    const left = ownedCountOf(op.key)

    if (queued || left <= 0) return

    if (left === 1) spentOut(op.key)
    ledger.enqueue(op)
  }

  return { spendCharges }
}
