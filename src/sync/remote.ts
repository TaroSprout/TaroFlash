export type PulledEntry = {
  seq: number
  change_id: string
  write_name: string
  format: number
  args: unknown
}

export type PulledPage = { entries: PulledEntry[]; has_more: boolean }

export type OutgoingChange = {
  change_id: string
  write_name: string
  format: number
  args: unknown
}

export type RemotePull = (after: number, limit: number) => Promise<PulledPage>

export type RemoteSend = (
  batch: readonly OutgoingChange[]
) => Promise<readonly { change_id: string }[]>
