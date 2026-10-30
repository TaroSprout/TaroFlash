import { useQuery, useQueryCache } from '@pinia/colada'
import { useSessionStore } from '@/stores/session'
import { fetchResolvedCapabilities } from '../db'

/** Keyed on the session user id and disabled until auth resolves, so it never fires as an anon caller and caches an empty result. */
export const resolvedCapabilitiesQuery = () => {
  const session = useSessionStore()
  return {
    key: ['capabilities', 'resolved', session.user?.id ?? ''],
    query: fetchResolvedCapabilities,
    enabled: Boolean(session.user?.id)
  }
}

export function useResolvedCapabilitiesQuery() {
  return useQuery(resolvedCapabilitiesQuery)
}

/**
 * Loads the caller's resolved capabilities, joining the fetch already in flight.
 * A route guard awaits it so a gate read on a fresh load sees the server's
 * answer, not `isLive`'s pre-load fallback.
 */
export function prefetchResolvedCapabilities() {
  const options = resolvedCapabilitiesQuery()

  if (!options.enabled) return Promise.resolve()

  const cache = useQueryCache()
  const entry = cache.ensure({ key: options.key, query: options.query })
  return cache.refresh(entry)
}
