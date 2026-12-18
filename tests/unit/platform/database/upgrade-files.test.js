import { describe, test, expect } from 'vite-plus/test'
import { upgradesFromFiles } from '@/platform/database/upgrade-files'

const journal = { entries: [{ tag: '0000_first' }, { tag: '0001_second' }] }

describe('upgradesFromFiles', () => {
  test('journal order sets the versions, not file order', () => {
    const files = {
      './sql/0001_second.sql': 'create table b (y)',
      './sql/0000_first.sql': 'create table a (x)'
    }

    expect(upgradesFromFiles(journal, files)).toEqual([
      { version: 1, statements: ['create table a (x)'] },
      { version: 2, statements: ['create table b (y)'] }
    ])
  })

  test('statements split on breakpoints, trimmed, with empty pieces dropped', () => {
    const files = {
      './sql/0000_first.sql':
        'create table a (x);\n--> statement-breakpoint\ncreate index a_x on a (x);\n--> statement-breakpoint\n',
      './sql/0001_second.sql': ''
    }

    const [first, second] = upgradesFromFiles(journal, files)

    expect(first.statements).toEqual(['create table a (x);', 'create index a_x on a (x);'])
    expect(second.statements).toEqual([])
  })

  test('a journal entry without a file throws', () => {
    const files = { './sql/0000_first.sql': 'create table a (x)' }

    expect(() => upgradesFromFiles(journal, files)).toThrow(/0001_second/)
  })
})
