import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const evaluate = (expression) =>
  createSandbox().evaluate(
    `import { toCounts, growth } from './scripts/guards/counts.ts'\nconsole.log(JSON.stringify(${expression}))`
  )

describe('counts', () => {
  it('reads an object baseline as-is', () => {
    expect(evaluate(`toCounts('{"a.ts":3}')`)).toEqual({ 'a.ts': 3 })
  })

  it('reads the legacy array format as count 1 per file', () => {
    expect(evaluate(`toCounts('["a.ts","b.ts"]')`)).toEqual({ 'a.ts': 1, 'b.ts': 1 })
  })

  it('reports only entries whose count rose, treating a missing base entry as 0', () => {
    const lines = evaluate(
      `growth('p.json', { 'a.ts': 1, 'b.ts': 2 }, { 'a.ts': 2, 'b.ts': 1, 'c.ts': 1 })`
    )
    expect(lines).toEqual([
      'p.json: a.ts allows 2, base allowed 1',
      'p.json: c.ts allows 1, base allowed 0'
    ])
  })

  it('reports nothing when counts are unchanged or shrank', () => {
    expect(evaluate(`growth('p.json', { 'a.ts': 2 }, { 'a.ts': 2 })`)).toEqual([])
    expect(evaluate(`growth('p.json', { 'a.ts': 2 }, {})`)).toEqual([])
  })
})
