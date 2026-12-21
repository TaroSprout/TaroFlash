import type { ChangeTx } from '../change-transaction'
import type { WriteRegistry } from '../registry'
import type { ReplayableWrite } from '../write'
import { readPending, settlePulled, type UnsentChange } from './entries'
import { journaled } from './journal'
import { rewindPending, type Restores } from './restore'

export type Lookup = Pick<WriteRegistry, 'find'>

export type Pulled = { pulled_ids: readonly string[]; apply: () => Promise<void> }

export type RebaseContext = { restores: Restores; registry: Lookup }

type ReplayStep = { write: ReplayableWrite; args: unknown; change_id: string }

function replayable(change: UnsentChange, registry: Lookup): ReplayStep {
  const lookup = registry.find(change.write_name, change.format)

  if (lookup.status !== 'found') throw new Error(`pending write ${change.write_name} is not known`)

  return { write: lookup.write, args: change.args, change_id: change.change_id }
}

async function replayAll(tx: ChangeTx, member_id: string, steps: readonly ReplayStep[]) {
  for (const { write, args, change_id } of steps) {
    const apply = () => write.apply(tx.queries, args, member_id)

    await journaled(tx.raw, change_id, apply)
  }
}

async function replayPending(tx: ChangeTx, member_id: string, registry: Lookup) {
  const pending = await readPending(tx.raw, member_id)
  const steps = pending.map((change) => replayable(change, registry))

  await replayAll(tx, member_id, steps)
}

export function rebaser(ctx: RebaseContext) {
  return async (tx: ChangeTx, member_id: string, { pulled_ids, apply }: Pulled) => {
    await rewindPending(tx, member_id, ctx.restores)
    await apply()
    await settlePulled(tx.raw, member_id, pulled_ids)
    await replayPending(tx, member_id, ctx.registry)
  }
}
