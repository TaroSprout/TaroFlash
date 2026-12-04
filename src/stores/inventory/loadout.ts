import { computed } from 'vue'
import type { DataStateStatus } from '@pinia/colada'
import {
  useLoadoutQuery,
  useSetLoadoutMutation,
  type LoadoutEntry,
  type SetLoadoutVars
} from '@/api/inventory'
import { useLedgerLane } from '@/stores/ledger'
import { useMutationQueue } from '@/stores/outbox'
import { useSessionStore } from '@/stores/session'
import { LOADOUT_SLOTS, type PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

type OwnedQuery = { status: () => DataStateStatus; refresh: () => Promise<unknown> }

export function useLoadout(ownedCountOf: OwnedCount, owned: OwnedQuery) {
  const session = useSessionStore()
  const lane = useLedgerLane()
  const queue = useMutationQueue<LoadoutEntry, SetLoadoutVars>({
    mutation: useSetLoadoutMutation,
    vars: (member_id, batch) => ({ member_id, keys: newestKeys(batch), batch }),
    run: lane.run
  })
  const confirmed = useLoadoutQuery(() => session.user?.id, queue.in_flight)

  const equipped = computed<readonly PowerUpKey[]>(
    () => queue.unsynced.value.at(-1)?.keys ?? confirmed.data.value ?? []
  )

  const effectiveLoadout = computed(() => equipped.value.filter((key) => ownedCountOf(key) > 0))

  const statuses = computed(() => [owned.status(), confirmed.status.value])

  const loadoutSettled = computed(() => !statuses.value.includes('pending'))

  const startingLoadout = computed<readonly PowerUpKey[] | null>(() => {
    if (!loadoutSettled.value) return null
    if (statuses.value.includes('error')) return []

    return effectiveLoadout.value
  })

  async function loadoutReady(): Promise<void> {
    const owned_read = owned.refresh()
    const loadout_read = confirmed.refresh()

    await Promise.allSettled([owned_read, loadout_read])
  }

  function canEquip(key: PowerUpKey): boolean {
    const loadout = effectiveLoadout.value

    return !loadout.includes(key) && ownedCountOf(key) > 0 && loadout.length < LOADOUT_SLOTS
  }

  function equip(key: PowerUpKey): boolean {
    if (!canEquip(key)) return false

    queue.enqueue({ keys: [...effectiveLoadout.value, key] })

    return true
  }

  function unequip(key: PowerUpKey): boolean {
    const loadout = effectiveLoadout.value

    if (!loadout.includes(key)) return false

    const keys = loadout.filter((equipped_key) => equipped_key !== key)

    queue.enqueue({ keys })

    return true
  }

  return {
    equipped,
    effectiveLoadout,
    loadoutSettled,
    startingLoadout,
    loadoutReady,
    canEquip,
    equip,
    unequip
  }
}

function newestKeys(batch: readonly LoadoutEntry[]): PowerUpKey[] {
  return batch.at(-1)?.keys ?? []
}
