export type SqlValue = string | number | bigint | null | Uint8Array

export type Row = Record<string, SqlValue>

export interface Executor {
  exec(sql: string, params?: SqlValue[]): Promise<void>
  query<T extends Row = Row>(sql: string, params?: SqlValue[]): Promise<T[]>
  values(sql: string, params?: SqlValue[]): Promise<SqlValue[][]>
}

export interface Upgrade {
  version: number
  up(tx: Executor): Promise<void>
}

export interface Database extends Executor {
  transaction<T>(fn: (tx: Executor) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export interface Connection {
  run(sql: string, params: SqlValue[]): Promise<void>
  all(sql: string, params: SqlValue[]): Promise<Row[]>
  values(sql: string, params: SqlValue[]): Promise<SqlValue[][]>
  close(): Promise<void>
}

export type ErrorPayload = { name: string; message: string }

export type RequestBody =
  | { op: 'open'; name: string }
  | { op: 'run' | 'all' | 'values'; sql: string; params: SqlValue[] }
  | { op: 'close' }

export type Request = RequestBody & { id: number }

export type Success = { id: number; ok: true; rows?: Row[] | SqlValue[][] }

export type Reply = Success | { id: number; ok: false; error: ErrorPayload }
