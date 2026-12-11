import { sendLedgerRun, type LedgerPatch, type LedgerState } from '@/api/ledger'
import type { SyncDomain, SyncSent } from '@/stores/sync'
import { parseOp, type LedgerOp } from './op-builders'
import { apply, nextRun, requestOf } from './ops'

type LedgerDomain = SyncDomain<LedgerOp, LedgerState, LedgerPatch>

async function sendRun(pending: readonly LedgerOp[]): Promise<SyncSent<LedgerOp, LedgerPatch>> {
  const run = nextRun(pending)
  const request = requestOf(run)

  if (!request) return { run, reply: {} }

  const reply = await sendLedgerRun(request)

  return { run, reply }
}

export function ledgerDomain(adopt: LedgerDomain['adopt']): LedgerDomain {
  return { name: 'ledger', parse: parseOp, apply, send: sendRun, adopt }
}
