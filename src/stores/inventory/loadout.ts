import { computed } from 'vue'
import {
  useLoadoutQuery,
  useSetLoadoutMutation,
  type LoadoutEntry,
  type SetLoadoutVars
} from '@/api/inventory'
import { useLedgerQueue } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'
import { LOADOUT_SLOTS, type PowerUpKey } from '@shared/powerups'

type OwnedCount = (key: PowerUpKey) => number

export function useLoadout(ownedCountOf: OwnedCount) {
  const session = useSessionStore()
  const queue = useLedgerQueue<LoadoutEntry, SetLoadoutVars>({
    mutation: useSetLoadoutMutation,
    vars: (member_id, batch) => ({ member_id, keys: newestKeys(batch), batch })
  })
  const confirmed = useLoadoutQuery(() => session.user?.id, queue.in_flight)

  const equipped = computed<readonly PowerUpKey[]>(
    () => queue.unsynced.value.at(-1)?.keys ?? confirmed.data.value ?? []
  )

  const effectiveLoadout = computed(() => equipped.value.filter((key) => ownedCountOf(key) > 0))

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

  return { equipped, effectiveLoadout, canEquip, equip, unequip }
}

function newestKeys(batch: readonly LoadoutEntry[]): PowerUpKey[] {
  return batch.at(-1)?.keys ?? []
}
