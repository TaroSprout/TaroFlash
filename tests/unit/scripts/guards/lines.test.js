import { afterEach, describe, expect, it } from 'vite-plus/test'
import { MAX_FILE_LINES, countCodeLines } from '../../../../scripts/guards/lines.ts'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

describe('countCodeLines', () => {
  it('skips blank and whitespace-only lines', () => {
    expect(countCodeLines('a\n\n   \nb\n', false)).toBe(2)
  })

  it('counts comment lines when not stripping', () => {
    expect(countCodeLines('// c\n/* b */\ncode', false)).toBe(3)
  })

  it('drops line comments and single-line block comments when stripping', () => {
    expect(countCodeLines('// c\n/* b */\ncode', true)).toBe(1)
  })

  it('drops every line of a multi-line block comment', () => {
    expect(countCodeLines('/*\n * x\n * y\n */\ncode', true)).toBe(1)
  })

  it('keeps code after a closed block comment line has ended', () => {
    expect(countCodeLines('/* a */\ncode\n// z\ncode2', true)).toBe(2)
  })

  it('does not treat a trailing comment on a code line as a comment line', () => {
    expect(countCodeLines('code // trailing', true)).toBe(1)
  })
})

describe('excessLineViolations', () => {
  const excess = (sandbox, strip) =>
    sandbox.evaluate(
      `import { excessLineViolations } from './scripts/guards/lines.ts'\nconsole.log(JSON.stringify(excessLineViolations(['f.ts'], ${strip}, 'File')))`
    )
  const body = (n) => Array.from({ length: n }, (_, i) => `const a${i} = 1`).join('\n')

  it('exposes a limit of 250', () => {
    expect(MAX_FILE_LINES).toBe(250)
  })

  it('returns nothing at exactly the limit', () => {
    expect(excess(createSandbox({ files: { 'f.ts': body(250) } }), true)).toEqual([])
  })

  it('emits one violation per line over the limit, numbered past the limit', () => {
    const result = excess(createSandbox({ files: { 'f.ts': body(253) } }), true)
    expect(result.map((violation) => violation.line)).toEqual([251, 252, 253])
    expect(result[0]).toEqual({
      file: 'f.ts',
      line: 251,
      message: 'File has 253 non-blank lines, limit is 250'
    })
  })

  it('counts comment lines toward the limit only when not stripping', () => {
    const text = `${body(250)}\n// c1\n// c2`
    const sandbox = createSandbox({ files: { 'f.ts': text } })
    expect(excess(sandbox, true)).toEqual([])
    expect(excess(sandbox, false)).toHaveLength(2)
  })
})
