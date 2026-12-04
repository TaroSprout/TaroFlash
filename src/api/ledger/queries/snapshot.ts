import { useQueryCache, type DataStateStatus } from '@pinia/colada'
import { computed, type MaybeRefOrGetter } from 'vue'
import { loadoutKey, ownedItemsKey, useLoadoutQuery, useOwnedItemsQuery } from '@/api/inventory'
import { paperclipBalanceKey, usePaperclipBalanceQuery } from '@/api/rewards'
import type { LedgerKind, LedgerPatch, LedgerState } from '../db'

type LedgerField = keyof LedgerState

type LedgerStatuses = Record<LedgerField, DataStateStatus>

const FIELD_KEYS: Record<LedgerField, (member_id: string) => string[]> = {
  balance: paperclipBalanceKey,
  owned: ownedItemsKey,
  loadout: loadoutKey
}

const LEFT_STALE: Partial<Record<LedgerKind, LedgerField[]>> = {
  spend: ['loadout']
}

function isLedgerField(field: string): field is LedgerField {
  return Object.hasOwn(FIELD_KEYS, field)
}

export function useLedgerSnapshot(
  member_id: MaybeRefOrGetter<string | undefined>,
  paused: MaybeRefOrGetter<boolean>
) {
  const queryCache = useQueryCache()
  const balance = usePaperclipBalanceQuery(member_id, paused)
  const owned = useOwnedItemsQuery(member_id, paused)
  const loadout = useLoadoutQuery(member_id, paused)

  const base = computed<LedgerState | undefined>(() => {
    const confirmed_balance = balance.data.value
    const confirmed_owned = owned.data.value
    const confirmed_loadout = loadout.data.value

    if (confirmed_balance === undefined) return undefined
    if (confirmed_owned === undefined || confirmed_loadout === undefined) return undefined

    return { balance: confirmed_balance, owned: confirmed_owned, loadout: confirmed_loadout }
  })

  const statuses = computed<LedgerStatuses>(() => ({
    balance: balance.status.value,
    owned: owned.status.value,
    loadout: loadout.status.value
  }))

  async function refresh(): Promise<void> {
    const reads = [balance.refresh(), owned.refresh(), loadout.refresh()]

    await Promise.allSettled(reads)
  }

  async function refetch(): Promise<void> {
    const reads = [balance.refetch(), owned.refetch(), loadout.refetch()]

    await Promise.allSettled(reads)
  }

  function adopt(patch_member_id: string, patch: LedgerPatch, kind: LedgerKind): void {
    const fields = Object.keys(patch)
      .filter(isLedgerField)
      .filter((field) => patch[field] !== undefined)

    for (const field of fields) write(patch_member_id, field, patch[field])
    for (const field of LEFT_STALE[kind] ?? []) invalidate(patch_member_id, field)
  }

  function write(patch_member_id: string, field: LedgerField, data: unknown): void {
    const key = FIELD_KEYS[field](patch_member_id)

    queryCache.cancelQueries({ key, exact: true })
    queryCache.setQueryData(key, data)
  }

  function invalidate(patch_member_id: string, field: LedgerField): void {
    const key = FIELD_KEYS[field](patch_member_id)

    queryCache.invalidateQueries({ key })
  }

  return { base, statuses, refresh, refetch, adopt }
}
