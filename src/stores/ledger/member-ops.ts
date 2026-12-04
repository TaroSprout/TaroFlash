import { computed, shallowRef } from 'vue'
import { useSessionStore } from '@/stores/session'
import type { LedgerOp } from './ops'
import { addToOutbox, readOutbox, removeFromOutbox } from './storage'

type MemberOps = { member_id: string; ops: LedgerOp[] }

export function useMemberOps() {
  const session = useSessionStore()
  const held = shallowRef<MemberOps | undefined>()

  const ops = computed<LedgerOp[]>(() => {
    const member_id = session.user?.id

    if (!member_id) return []
    if (held.value?.member_id === member_id) return held.value.ops

    return readOutbox(member_id)
  })

  function has(op: LedgerOp): boolean {
    return ops.value.some(({ id }) => id === op.id)
  }

  function add(member_id: string, op: LedgerOp): void {
    addToOutbox(member_id, op)
    held.value = { member_id, ops: [...ops.value, op] }
  }

  function remove(member_id: string, sent: ReadonlySet<string>): void {
    removeFromOutbox(member_id, sent)

    if (session.user?.id !== member_id) return

    held.value = { member_id, ops: ops.value.filter(({ id }) => !sent.has(id)) }
  }

  function forget(): void {
    held.value = undefined
  }

  function resync(): boolean {
    const member_id = session.user?.id

    if (!member_id) return false

    const before = ops.value
    const stored = readOutbox(member_id)

    held.value = { member_id, ops: stored }

    return before.some((op) => !stored.some(({ id }) => id === op.id))
  }

  return { ops, has, add, remove, forget, resync }
}
