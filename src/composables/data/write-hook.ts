import { useDeviceHandle } from '@/composables/device-database'
import type { DeviceWrites } from '@/data/device-writes'
import { useMemberStore } from '@/stores/member'
import type { InputOf, ResponseOf, WriteSet } from '@/sync'

export class NoMemberError extends Error {
  constructor() {
    super('a device write needs a signed-in member')
    this.name = 'NoMemberError'
  }
}

type WriteCalls<W extends WriteSet> = {
  [K in keyof W]: (input: InputOf<W[K]>) => Promise<ResponseOf<W[K]>>
}

type BatchCalls<W extends WriteSet> = {
  [K in keyof W]: (inputs: readonly InputOf<W[K]>[]) => Promise<ResponseOf<W[K]>[]>
}

type PortCall = (member_id: string, payload: never) => Promise<unknown>

function useMemberCalls<K extends string>(names: readonly K[], port: Record<K, PortCall>) {
  const member = useMemberStore()

  function call(name: K) {
    return async (payload: never) => {
      const member_id = member.id

      if (!member_id) throw new NoMemberError()

      return port[name](member_id, payload)
    }
  }

  const calls = names.map((name) => [name, call(name)] as const)

  return Object.fromEntries(calls)
}

export function memberWrites<K extends keyof DeviceWrites>(writes: Pick<DeviceWrites, K>) {
  const names = Object.keys(writes) as K[]

  return function useKindWrites(): WriteCalls<Pick<DeviceWrites, K>> {
    const handle = useDeviceHandle()

    return useMemberCalls(names, handle.writes) as WriteCalls<Pick<DeviceWrites, K>>
  }
}

export function memberBatches<K extends keyof DeviceWrites>(writes: Pick<DeviceWrites, K>) {
  const names = Object.keys(writes) as K[]

  return function useKindBatches(): BatchCalls<Pick<DeviceWrites, K>> {
    const handle = useDeviceHandle()

    return useMemberCalls(names, handle.batches) as BatchCalls<Pick<DeviceWrites, K>>
  }
}
