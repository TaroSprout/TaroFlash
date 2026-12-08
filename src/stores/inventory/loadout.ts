import { computed } from 'vue'
import { equipOp, useLedgerStore } from '@/stores/ledger'
import { isSlottedKey, LOADOUT_SLOTS, SLOTTED_POWER_UPS, type SlottedKey } from '@shared/powerups'

type OwnedCount = (key: SlottedKey) => number

export function useLoadout(ownedCountOf: OwnedCount) {
  const ledger = useLedgerStore()

  const equipped = computed<readonly SlottedKey[]>(() => ledger.visible.loadout ?? [])

  const effectiveLoadout = computed(() => equipped.value.filter((key) => ownedCountOf(key) > 0))

  const loadoutFull = computed(() => effectiveLoadout.value.length >= LOADOUT_SLOTS)

  const pouched = computed<readonly SlottedKey[]>(() =>
    SLOTTED_POWER_UPS.map(({ item }) => item.key).filter(
      (key) => ownedCountOf(key) > 0 && !effectiveLoadout.value.includes(key)
    )
  )

  const statuses = computed(() => [ledger.statuses.owned, ledger.statuses.loadout])

  const loadoutSettled = computed(() => !statuses.value.includes('pending'))

  const startingLoadout = computed<readonly SlottedKey[] | null>(() => {
    if (!loadoutSettled.value) return null
    if (statuses.value.includes('error')) return []

    return effectiveLoadout.value
  })

  function loadoutReady(): Promise<void> {
    return ledger.refresh()
  }

  function canEquip(key: SlottedKey): boolean {
    const loadout = effectiveLoadout.value

    return (
      isSlottedKey(key) &&
      !loadout.includes(key) &&
      ownedCountOf(key) > 0 &&
      loadout.length < LOADOUT_SLOTS
    )
  }

  function equip(key: SlottedKey): boolean {
    if (!canEquip(key)) return false

    const op = equipOp([...effectiveLoadout.value, key])

    ledger.enqueue(op)

    return true
  }

  function unequip(key: SlottedKey): boolean {
    const loadout = effectiveLoadout.value

    if (!loadout.includes(key)) return false

    const keys = loadout.filter((equipped_key) => equipped_key !== key)
    const op = equipOp(keys)

    ledger.enqueue(op)

    return true
  }

  return {
    equipped,
    effectiveLoadout,
    loadoutFull,
    pouched,
    loadoutSettled,
    startingLoadout,
    loadoutReady,
    canEquip,
    equip,
    unequip
  }
}
