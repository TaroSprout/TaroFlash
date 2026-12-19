import { useWritePort } from '@/composables/device-engine'
import type { DeviceWrites } from '@/data/device-writes'
import { useMemberStore } from '@/stores/member'
import type { InputOf } from '@/sync'

export class NoMemberError extends Error {
  constructor() {
    super('a device write needs a signed-in member')
    this.name = 'NoMemberError'
  }
}

export function useWrites() {
  const port = useWritePort()
  const member = useMemberStore()

  return async <K extends keyof DeviceWrites>(name: K, input: InputOf<DeviceWrites[K]>) => {
    const member_id = member.id

    if (!member_id) throw new NoMemberError()

    const writes = await port()

    return writes[name](member_id, input)
  }
}
