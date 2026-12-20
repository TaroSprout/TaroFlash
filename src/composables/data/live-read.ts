import { onScopeDispose, shallowRef } from 'vue'
import { useDeviceDatabase } from '@/composables/device-database'
import { useReadPort } from '@/composables/device-engine'
import { useMemberStore } from '@/stores/member'
import type { DeviceDatabaseStatus, Read, ReadOutcome } from '@/sync'
import logger from '@/utils/logger'

type BlockedStatus = Exclude<DeviceDatabaseStatus, 'opening' | 'ready'>

export type LiveReadError = { reason: BlockedStatus } | { reason: 'query'; cause: unknown }

function useLiveRead<Args extends unknown[], Result>(read: Read<Args, Result>, args: Args) {
  const { settled } = useDeviceDatabase()
  const read_port = useReadPort()
  const member = useMemberStore()
  const member_id = member.id

  const data = shallowRef<Result>()
  const error = shallowRef<LiveReadError | null>(null)
  const loading = shallowRef(true)
  let disposed = false
  let unsubscribe: (() => void) | undefined

  onScopeDispose(() => {
    disposed = true
    unsubscribe?.()
  })

  function show(result: Result) {
    data.value = result
    error.value = null
  }

  function fail(cause: unknown) {
    error.value = { reason: 'query', cause }
    logger.error('Live read failed', cause)
  }

  function receive(outcome: ReadOutcome<Result>) {
    loading.value = false

    if ('error' in outcome) return fail(outcome.error)

    show(outcome.data)
  }

  function halt(status: DeviceDatabaseStatus) {
    if (disposed) return

    loading.value = false

    if (status === 'opening' || status === 'ready') return

    error.value = { reason: status }
  }

  async function open(status: DeviceDatabaseStatus) {
    const reads = await read_port

    if (disposed || status !== 'ready' || !reads || !member_id) return halt(status)

    unsubscribe = reads.watch(read, { member_id, args }, receive)
  }

  void settled.then(open)

  return { data, loading, error }
}

export function live<Args extends unknown[], Result>(read: Read<Args, Result>) {
  return (...args: Args) => useLiveRead(read, args)
}
