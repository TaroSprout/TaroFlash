import sqlite3InitModule, {
  type OpfsSAHPoolDatabase,
  type SAHPoolUtil
} from '@sqlite.org/sqlite-wasm'
import { DatabaseBusyError, toPayload } from './errors'
import type { Reply, Request, Row, SqlValue } from './types'

const POOL_NAME = 'taroflash'
const LOCK_PREFIX = 'taroflash-db:'

type Scope = {
  onmessage: ((event: MessageEvent<Request>) => void) | null
  postMessage(reply: Reply): void
}

type Session = { db: OpfsSAHPoolDatabase; pool: SAHPoolUtil; release: () => void }

const scope = self as unknown as Scope
let session: Session | null = null

function acquireLock(name: string): Promise<(() => void) | null> {
  return new Promise((resolve) => {
    navigator.locks.request(LOCK_PREFIX + name, { ifAvailable: true }, (lock) => {
      if (!lock) return resolve(null)

      return new Promise<void>((release) => resolve(release))
    })
  })
}

async function open(name: string) {
  const release = await acquireLock(name)

  if (!release) throw new DatabaseBusyError(`Database "${name}" is open in another tab`)

  const sqlite3 = await sqlite3InitModule()
  const pool = await sqlite3.installOpfsSAHPoolVfs({ name: POOL_NAME })
  const db = new pool.OpfsSAHPoolDb(`/${name}.sqlite3`)

  session = { db, pool, release }
}

function connected(): OpfsSAHPoolDatabase {
  if (!session) throw new Error('Database is not open')

  return session.db
}

function close() {
  if (!session) return

  session.db.close()
  session.pool.pauseVfs()
  session.release()
  session = null
}

async function handle(request: Request): Promise<Row[] | SqlValue[][] | undefined> {
  if (request.op === 'open') await open(request.name)
  else if (request.op === 'run') connected().exec({ sql: request.sql, bind: request.params })
  else if (request.op === 'all')
    return connected().selectObjects(request.sql, request.params) as Row[]
  else if (request.op === 'values')
    return connected().selectArrays(request.sql, request.params) as SqlValue[][]
  else close()

  return undefined
}

scope.onmessage = async ({ data: request }) => {
  try {
    const rows = await handle(request)
    scope.postMessage({ id: request.id, ok: true, rows })
  } catch (error) {
    const payload = toPayload(error)
    scope.postMessage({ id: request.id, ok: false, error: payload })
  }
}
