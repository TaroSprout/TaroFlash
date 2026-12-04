import { computed } from 'vue'
import { useSpendChargesMutation, type ChargeSpend, type OwnedItems } from '@/api/inventory'
import { useLedgerLane } from '@/stores/ledger'
import { useSyncQueue } from '@/stores/outbox'
import { useSessionStore } from '@/stores/session'
import type { PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

type SpentOut = (key: PowerUpKey) => void

type SpendOptions = { recover?: boolean }

function spendId({ key, occasion }: ChargeSpend): string {
  return JSON.stringify([key, occasion])
}

export function useCharges(ownedCountOf: OwnedCount, spentOut: SpentOut) {
  const session = useSessionStore()
  const lane = useLedgerLane()

  let spent = new Set<string>()
  let recovering = new WeakSet<ChargeSpend>()

  const queue = useSyncQueue({
    mutation: useSpendChargesMutation,
    vars: (member_id, spends) => ({ member_id, spends }),
    run: lane.run,
    onReset: forget
  })

  const pending = computed(() => tally(queue.unsynced.value))

  function tally(spends: readonly ChargeSpend[]): OwnedItems {
    return spends.reduce<OwnedItems>(
      (counts, entry) =>
        recovering.has(entry) ? counts : { ...counts, [entry.key]: (counts[entry.key] ?? 0) - 1 },
      {}
    )
  }

  function forget(): void {
    spent = new Set()
    recovering = new WeakSet()
  }

  function spendCharges(
    keys: readonly PowerUpKey[],
    occasion: string,
    { recover = false }: SpendOptions = {}
  ): void {
    if (!session.user?.id) return

    for (const key of keys) spendOne({ key, occasion }, recover)
  }

  function spendOne(entry: ChargeSpend, recover: boolean): void {
    const id = spendId(entry)

    if (spent.has(id)) return

    if (recover) return recoverOne(id, entry)

    spendLive(id, entry)
  }

  function recoverOne(id: string, entry: ChargeSpend): void {
    spent.add(id)
    recovering.add(entry)
    queue.enqueue(entry)
  }

  function spendLive(id: string, entry: ChargeSpend): void {
    const left = ownedCountOf(entry.key)

    if (left <= 0) return

    spent.add(id)
    if (left === 1) spentOut(entry.key)
    queue.enqueue(entry)
  }

  return { source: { pending, in_flight: queue.in_flight }, spendCharges }
}
