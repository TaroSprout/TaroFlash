import type { ComputedRef } from 'vue'
import type { EventHook } from '@/utils/event-hook'

export type SyncOp = { id: string }

export type SyncSent<Op, Reply> = { run: readonly Op[]; reply: Reply }

export type SyncDomain<Op extends SyncOp, State, Reply> = {
  name: string
  parse: (stored: unknown) => Op | undefined
  apply: (state: State, op: Op) => State
  send: (pending: readonly Op[]) => Promise<SyncSent<Op, Reply>>
  adopt: (member_id: string, reply: Reply) => void
}

export type SyncLane<Op extends SyncOp, State> = {
  member_id: ComputedRef<string | undefined>
  ops: ComputedRef<Op[]>
  in_flight: () => boolean
  save: (op: Op) => Promise<void>
  fold: (base: State) => State
  resynced: EventHook
}
