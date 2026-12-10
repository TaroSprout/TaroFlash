import { useQuery } from '@pinia/colada'
import { fetchRun } from '../db'

export function runKey() {
  return ['run']
}

export function useRunQuery() {
  return useQuery({
    key: runKey,
    query: fetchRun,
    enabled: () => false
  })
}
