import { useDeviceHandle } from '@/composables/device-database'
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
  const handle = useDeviceHandle()
  const member = useMemberStore()

  return async <K extends keyof DeviceWrites>(name: K, input: InputOf<DeviceWrites[K]>) => {
    const member_id = member.id

    if (!member_id) throw new NoMemberError()

    return handle.writes[name](member_id, input)
  }
}
