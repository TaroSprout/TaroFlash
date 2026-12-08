import type { ErrorPayload } from './types'

const BUSY = 'DatabaseBusyError'

export class DatabaseBusyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = BUSY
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
