import type { Executor } from '@/platform/database'
import type { ChangeCapture } from '../change-capture'
import type { WriteRegistry } from '../registry'
import type { PulledEntry } from '../remote'
import { applyChange, journaledApply, resolveChange, type LoggedChange } from './changes'
import { readCursor, writeCursor } from './cursor'
import { readPending, settlePulled, type UnsentChange } from './entries'
import { rewindPending, type Restores } from './restore'

type PageContext = {
  capture: Pick<ChangeCapture, 'change' | 'journaled'>
  registry: WriteRegistry
  restores: Restores
}

type PulledChange = LoggedChange & { seq: number }

type ResolvedPage = { ready: PulledChange[]; blocked: boolean }

export type AppliedPage = { blocked: boolean }

function resolvePage(entries: readonly PulledEntry[], registry: WriteRegistry): ResolvedPage {
  const ready: PulledChange[] = []

  for (const entry of entries) {
    const change = resolveChange(entry, registry)

    if (!change) return { ready, blocked: true }

    ready.push({ ...change, seq: entry.seq })
  }

  return { ready, blocked: false }
}

function resolvePending(entry: UnsentChange, registry: WriteRegistry): LoggedChange {
  const change = resolveChange(entry, registry)

  if (!change) throw new Error(`pending write ${entry.write_name} is not known`)

  return change
}

export function pageApplier({ capture, registry, restores }: PageContext) {
  const applyJournaled = journaledApply(capture)

  async function replayPending(tx: Executor, member_id: string) {
    const pending = await readPending(tx, member_id)
    const changes = pending.map((entry) => resolvePending(entry, registry))

    for (const change of changes) await applyJournaled(tx, member_id, change)
  }

  async function land(tx: Executor, member_id: string, ready: readonly PulledChange[]) {
    const cursor = await readCursor(tx, member_id)
    const fresh = ready.filter(({ seq }) => seq > cursor)

    if (fresh.length === 0) return

    const pulled_ids = fresh.map(({ change_id }) => change_id)
    const last_seq = fresh[fresh.length - 1].seq

    await rewindPending(tx, member_id, restores)

    for (const change of fresh) await applyChange(tx, member_id, change)

    await settlePulled(tx, member_id, pulled_ids)
    await replayPending(tx, member_id)
    await writeCursor(tx, member_id, last_seq)
  }

  return async (member_id: string, entries: readonly PulledEntry[]): Promise<AppliedPage> => {
    const { ready, blocked } = resolvePage(entries, registry)

    if (ready.length === 0) return { blocked }

    await capture.change((tx) => land(tx, member_id, ready))

    return { blocked }
  }
}
