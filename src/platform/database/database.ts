import type { Connection, Database, Executor, Row, SqlValue } from './types'

type Enqueue = <T>(task: () => Promise<T>) => Promise<T>

function createQueue(): Enqueue {
  let tail: Promise<unknown> = Promise.resolve()

  return (task) => {
    const result = tail.then(task)
    tail = result.catch(() => undefined)
    return result
  }
}

function transactionHandle(connection: Connection) {
  let open = true

  function guard() {
    if (!open) throw new Error('Transaction already finished')
  }

  const tx: Executor = {
    async exec(sql, params = []) {
      guard()
      return connection.run(sql, params)
    },
    async query<T extends Row = Row>(sql: string, params: SqlValue[] = []) {
      guard()
      return connection.all(sql, params) as Promise<T[]>
    },
    async values(sql, params = []) {
      guard()
      return connection.values(sql, params)
    }
  }

  return { tx, finish: () => (open = false) }
}

type Handle = ReturnType<typeof transactionHandle>

async function within<T>(handle: Handle, fn: (tx: Executor) => Promise<T>) {
  try {
    return await fn(handle.tx)
  } finally {
    handle.finish()
  }
}

async function runTransaction<T>(connection: Connection, fn: (tx: Executor) => Promise<T>) {
  const handle = transactionHandle(connection)

  await connection.run('BEGIN', [])

  try {
    const value = await within(handle, fn)

    await connection.run('COMMIT', [])

    return value
  } catch (error) {
    await connection.run('ROLLBACK', []).catch(() => undefined)

    throw error
  }
}

export function createDatabase(connection: Connection): Database {
  const enqueue = createQueue()

  return {
    exec: (sql, params = []) => enqueue(() => connection.run(sql, params)),
    query: <T extends Row = Row>(sql: string, params: SqlValue[] = []) =>
      enqueue(() => connection.all(sql, params) as Promise<T[]>),
    values: (sql, params = []) => enqueue(() => connection.values(sql, params)),
    transaction: (fn) => enqueue(() => runTransaction(connection, fn)),
    close: () => enqueue(() => connection.close())
  }
}
