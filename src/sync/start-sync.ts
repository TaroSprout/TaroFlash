import type { CurrentMember } from './member-runner'
import { syncPass } from './pass'
import { pullMember, type PullChanges } from './pull'
import type { RemotePull, RemoteSend } from './remote'
import { sendBatch, type BatchChanges } from './send'
import { createSyncLoop, type SyncEnv } from './sync-loop'

export type WakeHook = (handler: () => unknown) => () => void

export type SyncChanges = BatchChanges & PullChanges

export type SyncSpec = {
  remote: { send: RemoteSend; pull: RemotePull }
  current_member: CurrentMember
  wake: readonly WakeHook[]
  onHalt: (member: string) => void
  env?: SyncEnv
}

export function startMemberSync(
  changes: SyncChanges,
  logged: WakeHook,
  spec: SyncSpec
): () => void {
  const send = sendBatch(changes, spec.remote.send)
  const pull = pullMember(changes, spec.remote.pull)
  const step = syncPass(send, pull)
  const loop = createSyncLoop(step, spec.current_member, { onHalt: spec.onHalt, env: spec.env })
  const kick = () => loop.kick()

  const hooks = [logged, ...spec.wake]
  const unsubscribes = hooks.map((hook) => hook(kick))

  void kick()

  return () => {
    unsubscribes.forEach((unsubscribe) => unsubscribe())
    loop.stop()
  }
}
