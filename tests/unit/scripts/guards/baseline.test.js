import { afterEach, describe, expect, it } from 'vite-plus/test'
import { countByFile, diffBaseline } from '../../../../scripts/guards/baseline.ts'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

const v = (file, line = 1) => ({ file, line, message: 'm' })

afterEach(cleanupSandboxes)

describe('countByFile', () => {
  it('counts violations per file', () => {
    expect(countByFile([v('a.ts'), v('b.ts'), v('a.ts', 2)])).toEqual({ 'a.ts': 2, 'b.ts': 1 })
  })

  it('returns an empty object for no violations', () => {
    expect(countByFile([])).toEqual({})
  })
})

describe('diffBaseline', () => {
  it('reports nothing when counts match the baseline', () => {
    expect(diffBaseline({ 'a.ts': 2 }, [v('a.ts'), v('a.ts', 2)])).toEqual({ over: [], stale: [] })
  })

  it('reports a file over its allowance with every violation found', () => {
    const found = [v('a.ts'), v('a.ts', 2)]
    const { over, stale } = diffBaseline({ 'a.ts': 1 }, found)
    expect(over).toEqual([{ file: 'a.ts', allowed: 1, found }])
    expect(stale).toEqual([])
  })

  it('treats a file absent from the baseline as allowing zero', () => {
    const { over } = diffBaseline({}, [v('new.ts')])
    expect(over).toEqual([{ file: 'new.ts', allowed: 0, found: [v('new.ts')] }])
  })

  it('reports a baselined file that dropped as stale', () => {
    const { over, stale } = diffBaseline({ 'a.ts': 3 }, [v('a.ts')])
    expect(over).toEqual([])
    expect(stale).toEqual([{ file: 'a.ts', allowed: 3, actual: 1 }])
  })

  it('reports a baselined file with no violations left as stale at zero', () => {
    const { stale } = diffBaseline({ 'gone.ts': 2 }, [])
    expect(stale).toEqual([{ file: 'gone.ts', allowed: 2, actual: 0 }])
  })
})

describe('readBaseline / writeBaseline', () => {
  const evaluate = (sandbox, body) =>
    sandbox.evaluate(
      `import { readBaseline, writeBaseline } from './scripts/guards/baseline.ts'\n${body}`
    )

  it('returns an empty baseline when the file is missing', () => {
    const sandbox = createSandbox()
    expect(evaluate(sandbox, `console.log(JSON.stringify(readBaseline('nope')))`)).toEqual({})
  })

  it('writes per-file counts sorted by path with a trailing newline', () => {
    const sandbox = createSandbox()
    evaluate(
      sandbox,
      `writeBaseline('x', [
        { file: 'b.ts', line: 1, message: 'm' },
        { file: 'a.ts', line: 1, message: 'm' },
        { file: 'b.ts', line: 2, message: 'm' }
      ])\nconsole.log('null')`
    )
    expect(sandbox.read('scripts/guards/baselines/x.json')).toBe(
      '{\n  "a.ts": 1,\n  "b.ts": 2\n}\n'
    )
  })

  it('reads back what was written', () => {
    const sandbox = createSandbox()
    const result = evaluate(
      sandbox,
      `writeBaseline('y', [{ file: 'a.ts', line: 1, message: 'm' }])\nconsole.log(JSON.stringify(readBaseline('y')))`
    )
    expect(result).toEqual({ 'a.ts': 1 })
  })
})
