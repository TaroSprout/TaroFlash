import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { createDatabase } from '@/platform/database/database'
import { nodeConnection, openNodeDatabase } from '@tests/helpers/node-database.js'

let db

function deferred() {
  let resolve
  const promise = new Promise((done) => (resolve = done))
  return { promise, resolve }
}

beforeEach(async () => {
  db = openNodeDatabase()
  await db.exec('create table notes (id integer primary key, body text)')
})

afterEach(async () => {
  await db.close()
})

describe('exec and query', () => {
  test('rows written with exec read back as objects', async () => {
    await db.exec("insert into notes (body) values ('first')")

    expect(await db.query('select id, body from notes')).toEqual([{ id: 1, body: 'first' }])
  })
})

describe('values', () => {
  test('rows read back as arrays and keep duplicate column names', async () => {
    await db.exec("insert into notes (body) values ('first')")

    const rows = await db.values(
      'select a.id, b.id, a.body from notes a join notes b on a.id = b.id'
    )

    expect(rows).toEqual([[1, 1, 'first']])
  })

  test('a transaction handle reads arrays too', async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.exec('insert into notes (body) values (?)', ['inside'])
      return tx.values('select body from notes')
    })

    expect(rows).toEqual([['inside']])
  })
})

describe('bound params', () => {
  test('string, number, null and blob values round-trip', async () => {
    await db.exec('create table bag (s text, n real, z, b blob)')
    await db.exec('insert into bag values (?, ?, ?, ?)', ['hi', 2.5, null, new Uint8Array([1, 2])])

    const [row] = await db.query('select * from bag')

    expect(row.s).toBe('hi')
    expect(row.n).toBe(2.5)
    expect(row.z).toBeNull()
    expect([...row.b]).toEqual([1, 2])
  })
})

describe('commit', () => {
  test('rows written in a transaction are visible after it resolves', async () => {
    const value = await db.transaction(async (tx) => {
      await tx.exec("insert into notes (body) values ('a')")
      await tx.exec("insert into notes (body) values ('b')")
      return 'done'
    })

    expect(value).toBe('done')
    expect(await db.query('select body from notes order by id')).toEqual([
      { body: 'a' },
      { body: 'b' }
    ])
  })
})

describe('rollback', () => {
  test('a throwing callback leaves no rows and rejects with its error', async () => {
    const failure = new Error('stop')

    const result = db.transaction(async (tx) => {
      await tx.exec("insert into notes (body) values ('a')")
      await tx.exec("insert into notes (body) values ('b')")
      throw failure
    })

    await expect(result).rejects.toBe(failure)
    expect(await db.query('select * from notes')).toEqual([])
  })

  test('a SQL error inside the callback rolls back and rejects with it', async () => {
    const result = db.transaction(async (tx) => {
      await tx.exec("insert into notes (body) values ('a')")
      await tx.exec('insert into missing values (1)')
    })

    await expect(result).rejects.toThrow(/missing/)
    expect(await db.query('select * from notes')).toEqual([])
  })
})

describe('ordering', () => {
  test('a write outside an open transaction waits until it commits', async () => {
    const gate = deferred()
    let seen_inside

    const held = db.transaction(async (tx) => {
      await tx.exec("insert into notes (body) values ('inside')")
      await gate.promise
      seen_inside = await tx.query('select body from notes')
    })
    const outside = db.exec("insert into notes (body) values ('outside')")

    gate.resolve()
    await Promise.all([held, outside])

    expect(seen_inside).toEqual([{ body: 'inside' }])
    expect(await db.query('select body from notes order by id')).toEqual([
      { body: 'inside' },
      { body: 'outside' }
    ])
  })

  test('a failed transaction does not jam the queue', async () => {
    const failed = db.transaction(async () => {
      throw new Error('stop')
    })
    await expect(failed).rejects.toThrow('stop')

    await db.exec("insert into notes (body) values ('after')")

    expect(await db.query('select body from notes')).toEqual([{ body: 'after' }])
  })
})

describe('late use', () => {
  test('a tx handle used after its callback resolved rejects', async () => {
    let escaped
    await db.transaction(async (tx) => {
      escaped = tx
    })

    await expect(escaped.exec("insert into notes (body) values ('late')")).rejects.toThrow()
    expect(await db.query('select * from notes')).toEqual([])
  })

  test('a tx handle is refused as soon as its callback fails, before the rollback lands', async () => {
    const connection = nodeConnection()
    const rollback_started = deferred()
    const rollback_gate = deferred()
    const gated = createDatabase({
      ...connection,
      run: async (sql, params) => {
        if (sql === 'ROLLBACK') {
          rollback_started.resolve()
          await rollback_gate.promise
        }
        return connection.run(sql, params)
      }
    })
    let escaped

    await gated.exec('create table notes (id integer primary key, body text)')
    const result = gated.transaction(async (tx) => {
      escaped = tx
      await tx.exec("insert into notes (body) values ('a')")
      throw new Error('stop')
    })
    await rollback_started.promise

    const late = escaped.exec("insert into notes (body) values ('late')")
    rollback_gate.resolve()

    await expect(late).rejects.toThrow()
    await expect(result).rejects.toThrow('stop')
    expect(await gated.query('select * from notes')).toEqual([])
    await gated.close()
  })
})
