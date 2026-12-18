import type { ErrorPayload } from './types'

const BUSY = 'DatabaseBusyError'

export class DatabaseBusyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = BUSY
  }
}

export class DatabaseNewerThanAppError extends Error {
  constructor(
    readonly stored_version: number,
    readonly app_version: number
  ) {
    super(`Database version ${stored_version} is newer than this app's version ${app_version}`)
    this.name = 'DatabaseNewerThanAppError'
  }
}

export type ForeignKeyViolation = { table: string; rowid: number | null; parent: string }

export class DanglingForeignKeyError extends Error {
  constructor(
    readonly version: number,
    readonly violations: ForeignKeyViolation[]
  ) {
    super(
      `Upgrade to version ${version} left ${violations.length} row(s) pointing at missing parents`
    )
    this.name = 'DanglingForeignKeyError'
  }
}

export function toPayload(error: unknown): ErrorPayload {
  if (error instanceof Error) return { name: error.name, message: error.message }

  return { name: 'Error', message: String(error) }
}

export function fromPayload(payload: ErrorPayload): Error {
  if (payload.name === BUSY) return new DatabaseBusyError(payload.message)

  const error = new Error(payload.message)
  error.name = payload.name
  return error
}
