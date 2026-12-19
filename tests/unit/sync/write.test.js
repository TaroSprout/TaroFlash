import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createChanges, defineWrite, newChangeId } from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

let db
let changes

const addNote = defineWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

const addNoteAndTag = defineWrite('add_note_and_tag', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  await tx.exec('insert into tags (label) values (?)', [args.label])
  return ['notes', 'tags', 'notes']
})

const touchNothing = defineWrite('touch_nothing', 1, async () => [])

const write_error = new Error('apply failed')

const failingWrite = defineWrite('failing', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  throw write_error
})

const clashingWrite = defineWrite('clashing', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  await tx.exec(
    "insert into unsent_changes (change_id, member_id, write_name, format, args) values (?, 'other', 'other', 1, '{}')",
    [args.change_id]
  )
  return ['notes']
})

function change(args, member_id = 'member-a') {
  return { change_id: newChangeId(), member_id, args }
}

async function count(table) {
  const [row] = await db.query(`select count(*) as total from ${table}`)
  return row.total
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  await db.exec('create table notes (body text)')
  await db.exec('create table tags (label text)')
  changes = createChanges(db, [addNote, addNoteAndTag, touchNothing, failingWrite, clashingWrite])
})

afterEach(async () => {
  await db.close()
})

describe('applying a write', () => {
  test('a successful write leaves its rows and one unsent entry', async () => {
    const made = change({ body: 'hello' })

    await changes.run(addNote, made)

    expect(await count('notes')).toBe(1)
    expect(await changes.readUnsent('member-a')).toEqual([
      {
        change_id: made.change_id,
        member_id: 'member-a',
        write_name: 'add_note',
        format: 1,
        args: { body: 'hello' }
      }
    ])
  })

  test('a write with null args logs and reads back null', async () => {
    const made = change(null)

    await changes.run(touchNothing, made)

    const [entry] = await changes.readUnsent('member-a')
    expect(entry.args).toBeNull()

    const [row] = await db.query('select args from unsent_changes')
    expect(row.args).toBe('null')
  })

  test('a failed write leaves neither rows nor an entry and rethrows the error', async () => {
    await expect(changes.run(failingWrite, change({ body: 'lost' }))).rejects.toBe(write_error)

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
  })

  test('a failed log append undoes the applied rows and rethrows', async () => {
    const listener = vi.fn()
    const made = change({ body: 'unlogged' })
    made.args.change_id = made.change_id
    changes.onTouched(listener)

    await expect(changes.run(clashingWrite, made)).rejects.toThrow(/UNIQUE/)

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
    expect(listener).not.toHaveBeenCalled()
  })

  test('the same change id twice applies once and logs one entry', async () => {
    const made = change({ body: 'once' })

    await changes.run(addNote, made)
    const repeat = await changes.run(addNote, made)

    expect(repeat).toEqual({ change_id: made.change_id, tables: [], logged: false })
    expect(await count('notes')).toBe(1)
    expect(await count('unsent_changes')).toBe(1)
  })

  test('a write the store was not given is refused before anything is logged', async () => {
    const listener = vi.fn()
    const stray = defineWrite('stray', 1, async (tx, args) => {
      await tx.exec('insert into notes (body) values (?)', [args.body])
      return ['notes']
    })
    changes.onTouched(listener)

    await expect(changes.run(stray, change({ body: 'stray' }))).rejects.toThrow(
      'write stray is not registered'
    )

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
    expect(listener).not.toHaveBeenCalled()
  })

  test('a different write under a registered name is refused', async () => {
    const impostor = defineWrite('add_note', 1, async (tx, args) => {
      await tx.exec('insert into notes (body) values (?)', [args.body])
      return ['notes']
    })

    await expect(changes.run(impostor, change({ body: 'impostor' }))).rejects.toThrow(
      'write add_note is not registered'
    )

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
  })

  test('new change ids are unique', () => {
    expect(newChangeId()).not.toBe(newChangeId())
  })
})

describe('touched tables', () => {
  test('a write reports each table it touched once', async () => {
    const made = change({ body: 'note', label: 'tag' })

    const result = await changes.run(addNoteAndTag, made)

    expect(result).toEqual({ change_id: made.change_id, tables: ['notes', 'tags'], logged: true })
  })

  test('a listener hears a write once with every table it touched', async () => {
    const listener = vi.fn()
    changes.onTouched(listener)

    await changes.run(addNoteAndTag, change({ body: 'note', label: 'tag' }))

    expect(listener).toHaveBeenCalledOnce()
    expect(listener).toHaveBeenCalledWith(['notes', 'tags'])
  })

  test('a failed write is not announced', async () => {
    const listener = vi.fn()
    changes.onTouched(listener)

    await expect(changes.run(failingWrite, change({ body: 'lost' }))).rejects.toBe(write_error)

    expect(listener).not.toHaveBeenCalled()
  })

  test('a repeated change id is not announced again', async () => {
    const listener = vi.fn()
    const made = change({ body: 'once' })
    changes.onTouched(listener)

    await changes.run(addNote, made)
    await changes.run(addNote, made)

    expect(listener).toHaveBeenCalledOnce()
  })

  test('a throwing listener neither fails the write nor silences later listeners', async () => {
    const later = vi.fn()
    changes.onTouched(() => {
      throw new Error('listener failed')
    })
    changes.onTouched(later)

    const made = change({ body: 'saved' })

    await expect(changes.run(addNote, made)).resolves.toEqual({
      change_id: made.change_id,
      tables: ['notes'],
      logged: true
    })
    expect(later).toHaveBeenCalledOnce()
  })

  test('an unsubscribed listener hears nothing', async () => {
    const listener = vi.fn()
    const off = changes.onTouched(listener)

    off()
    await changes.run(addNote, change({ body: 'quiet' }))

    expect(listener).not.toHaveBeenCalled()
  })
})

describe('logged changes', () => {
  test('a new change is announced with its member id', async () => {
    const listener = vi.fn()
    changes.onLogged(listener)

    await changes.run(addNote, change({ body: 'sent' }, 'member-b'))

    expect(listener).toHaveBeenCalledOnce()
    expect(listener).toHaveBeenCalledWith('member-b')
  })

  test('a repeated change id is not announced again', async () => {
    const listener = vi.fn()
    const made = change({ body: 'once' })
    changes.onLogged(listener)

    await changes.run(addNote, made)
    await changes.run(addNote, made)

    expect(listener).toHaveBeenCalledOnce()
  })

  test('a write that touches no tables is still announced', async () => {
    const listener = vi.fn()
    changes.onLogged(listener)

    const result = await changes.run(touchNothing, change(null))

    expect(result.logged).toBe(true)
    expect(listener).toHaveBeenCalledWith('member-a')
  })

  test('a failed write is not announced', async () => {
    const listener = vi.fn()
    changes.onLogged(listener)

    await expect(changes.run(failingWrite, change({ body: 'lost' }))).rejects.toBe(write_error)

    expect(listener).not.toHaveBeenCalled()
  })

  test('a throwing listener does not fail the write', async () => {
    changes.onLogged(() => {
      throw new Error('listener failed')
    })

    const result = await changes.run(addNote, change({ body: 'saved' }))

    expect(result.logged).toBe(true)
  })
})

describe('member id', () => {
  test('a write receives the change member id when it applies', async () => {
    const seen = []
    const recordMember = defineWrite('record_member', 1, async (tx, args, member_id) => {
      seen.push(member_id)
      return []
    })

    await createChanges(db, [recordMember]).run(recordMember, change(null, 'member-b'))

    expect(seen).toEqual(['member-b'])
  })
})
