import type { RecordRoundInput } from '@/data/study-sessions'
import { useWrites } from './write-hook'

export function useStudySessionWrites() {
  const write = useWrites()

  return {
    startSession: () => write('startSession', {}),
    closeSession: (session_id: string) => write('closeSession', { session_id }),
    recordRound: (round: RecordRoundInput) => write('recordRound', round)
  }
}
