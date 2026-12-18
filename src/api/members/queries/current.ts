import { useQuery, type UseQueryEntry } from '@pinia/colada'
import { useSessionStore } from '@/stores/session'
import { createEventHook } from '@/utils/event-hook'
import { fetchMemberById } from '../db'

const MEMBER_KEY_ROOT = 'member'

export const memberLoaded = createEventHook()

export function announceMemberLoaded(_data: unknown, entry: UseQueryEntry): void {
  if (entry.key[0] !== MEMBER_KEY_ROOT) return

  void memberLoaded.emit()
}

export function useCurrentMemberQuery() {
  const session = useSessionStore()
  return useQuery({
    key: () => [MEMBER_KEY_ROOT, session.user?.id ?? ''],
    query: async () => {
      const id = session.user?.id

      if (!id) return null

      return fetchMemberById(id)
    },
    enabled: () => Boolean(session.user?.id)
  })
}
