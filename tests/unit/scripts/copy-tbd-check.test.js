import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { findCopyTbd } from '../../../scripts/copy-tbd-check.mjs'

const createdRoots = []

afterEach(() => {
  for (const root of createdRoots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function makeRoot(files) {
  const root = mkdtempSync(join(tmpdir(), 'copy-tbd-'))
  createdRoots.push(root)
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(root, dirname(path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return { root, files: Object.keys(files) }
}

describe('findCopyTbd', () => {
  test('a COPY-TBD in a scanned source file is reported with its line', () => {
    const { root, files } = makeRoot({ 'src/foo.ts': 'const a = 1\nconst label = "COPY-TBD"\n' })

    const errors = findCopyTbd(root, files)

    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/^src\/foo\.ts:2 — /)
  })

  test('a clean scanned file reports nothing', () => {
    const { root, files } = makeRoot({ 'src/foo.vue': '<template><p>Hi</p></template>\n' })

    expect(findCopyTbd(root, files)).toEqual([])
  })

  test('migrations, script fixtures and unscanned paths are skipped', () => {
    const { root, files } = makeRoot({
      'supabase/migrations/1_x.sql': '-- COPY-TBD\n',
      'tests/unit/scripts/fixture.ts': 'const label = "COPY-TBD"\n',
      'docs/notes.md': 'COPY-TBD\n'
    })

    expect(findCopyTbd(root, files)).toEqual([])
  })
})
