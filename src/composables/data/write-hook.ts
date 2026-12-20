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

export function memberWrites<K extends keyof DeviceWrites>(writes: Pick<DeviceWrites, K>) {
  const names = Object.keys(writes) as K[]

  return function useKindWrites(): WriteCalls<Pick<DeviceWrites, K>> {
    const handle = useDeviceHandle()
    const member = useMemberStore()

    function call<N extends K>(name: N) {
      return async (input: InputOf<DeviceWrites[N]>) => {
        const member_id = member.id

        if (!member_id) throw new NoMemberError()

        return handle.writes[name](member_id, input)
      }
    }

    const calls = names.map((name) => [name, call(name)])

    return Object.fromEntries(calls) as WriteCalls<Pick<DeviceWrites, K>>
  }
}
