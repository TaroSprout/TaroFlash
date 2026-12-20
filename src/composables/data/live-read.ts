import { onScopeDispose, shallowRef } from 'vue'
import { useDeviceHandle } from '@/composables/device-database'
import { useMemberStore } from '@/stores/member'
import { DeviceUnavailableError, type BlockedStatus, type Read, type ReadOutcome } from '@/sync'
import logger from '@/utils/logger'

export type LiveReadError = { reason: BlockedStatus } | { reason: 'query'; cause: unknown }

function useLiveRead<Args extends unknown[], Result>(read: Read<Args, Result>, args: Args) {
  const handle = useDeviceHandle()
  const member = useMemberStore()
  const member_id = member.id
  const watching = Boolean(member_id)

  const data = shallowRef<Result>()
  const error = shallowRef<LiveReadError | null>(null)
  const loading = shallowRef(watching)

  const unsubscribe = member_id ? handle.reads.watch(read, { member_id, args }, receive) : null

  onScopeDispose(() => unsubscribe?.())

  function show(result: Result) {
    data.value = result
    error.value = null
  }

  function refuse(status: BlockedStatus) {
    error.value = { reason: status }
  }

  function fail(cause: unknown) {
    if (cause instanceof DeviceUnavailableError) return refuse(cause.status)

    error.value = { reason: 'query', cause }
    logger.error('Live read failed', cause)
  }

  function receive(outcome: ReadOutcome<Result>) {
    loading.value = false

    if ('error' in outcome) return fail(outcome.error)

    show(outcome.data)
  }

  return { data, loading, error }
}

export function live<Args extends unknown[], Result>(read: Read<Args, Result>) {
  return (...args: Args) => useLiveRead(read, args)
}
