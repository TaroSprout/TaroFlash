import { useMutation } from '@pinia/colada'
import { confirmRewardEvents } from '../db'

export function useConfirmRewardEventsMutation() {
  return useMutation({ mutation: confirmRewardEvents })
}
