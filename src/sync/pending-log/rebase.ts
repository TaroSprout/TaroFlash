import type { Executor } from '@/platform/database'
import type { WriteRegistry } from '../registry'
import type { RecordedTx } from '../table-changes'
import type { ReplayableWrite } from '../write'
import { readPending, settlePulled, type UnsentChange } from './entries'
import { journaled } from './journal'
import { rewindPending, type Restores } from './restore'

export type Lookup = Pick<WriteRegistry, 'find'>

export type PageTx = { tx: Executor; recorded: RecordedTx }

export type Pulled = { pulled_ids: readonly string[]; apply: () => Promise<void> }

export type RebaseContext = { restores: Restores; registry: Lookup }

type ReplayStep = { write: ReplayableWrite; args: unknown; change_id: string }

function replayable(change: UnsentChange, registry: Lookup): ReplayStep {
  const lookup = registry.find(change.write_name, change.format)

  if (lookup.status !== 'found') throw new Error(`pending write ${change.write_name} is not known`)

  return { write: lookup.write, args: change.args, change_id: change.change_id }
}

async function replayAll(page_tx: PageTx, member_id: string, steps: readonly ReplayStep[]) {
  const { tx, recorded } = page_tx

  for (const { write, args, change_id } of steps) {
    const apply = () => write.apply(recorded.queries, args, member_id)

    await journaled(tx, change_id, apply)
  }
}

async function replayPending(page_tx: PageTx, member_id: string, registry: Lookup) {
  const pending = await readPending(page_tx.tx, member_id)
  const steps = pending.map((change) => replayable(change, registry))

  await replayAll(page_tx, member_id, steps)
}

export function rebaser(ctx: RebaseContext) {
  return async (page_tx: PageTx, member_id: string, { pulled_ids, apply }: Pulled) => {
    await rewindPending(page_tx, member_id, ctx.restores)
    await apply()
    await settlePulled(page_tx.tx, member_id, pulled_ids)
    await replayPending(page_tx, member_id, ctx.registry)
  }
}
