import { useMutation } from '@pinia/colada'
import { recordRound } from '../db'

export function useRecordRoundMutation() {
  return useMutation({
    mutation: recordRound
  })
}
