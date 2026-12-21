import { createChangeTransactions } from '@/sync/change-transaction'
import { installTriggers } from '@/sync/member-log'

export async function changeTransactions(db, tables) {
  await installTriggers(db, tables)
  return createChangeTransactions(db, tables)
}
