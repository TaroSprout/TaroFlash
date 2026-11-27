import { useMutation } from '@pinia/colada'
import { closeStudySession } from '../db'

export function useCloseStudySessionMutation() {
  return useMutation({
    mutation: closeStudySession
  })
}
