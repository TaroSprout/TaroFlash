import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox, lines } from './sandbox.js'

afterEach(cleanupSandboxes)

const where = (violations) => violations.map(({ file, line }) => `${file}:${line}`)

describe('reward-engine-barrel-only', () => {
  const check = (files) =>
    createSandbox({ files, checks: ['reward-engine-barrel-only'] }).runCheck(
      'reward-engine-barrel-only'
    )

  it('allows the barrel itself', () => {
    expect(
      check({
        'src/a.ts': `import { key } from '@shared/rewards'`,
        'supabase/functions/f/b.ts': `export type { Paid } from "@shared/rewards"`
      })
    ).toEqual([])
  })

  it('flags an alias subpath in static, re-export, dynamic, and mocked imports', () => {
    expect(
      where(
        check({
          'src/a.ts': lines(
            `import { x } from '@shared/rewards/internal/engine.ts'`,
            `export { y } from '@shared/rewards/index.ts'`,
            `const z = await import('@shared/rewards/types.ts')`,
            `vi.mock('@shared/rewards/internal/registry/keys.ts')`,
            `import '@shared/rewards/internal/currency.ts'`
          )
        })
      )
    ).toEqual(['src/a.ts:1', 'src/a.ts:2', 'src/a.ts:3', 'src/a.ts:4', 'src/a.ts:5'])
  })

  it('flags a relative path that resolves into shared/rewards', () => {
    expect(
      where(
        check({
          'supabase/functions/f/a.ts': `import { x } from '../../../shared/rewards/index.ts'`,
          'src/b.vue': `<script setup>\nimport { y } from '../shared/rewards'\n</script>`
        })
      )
    ).toEqual(['src/b.vue:2', 'supabase/functions/f/a.ts:1'])
  })

  it('ignores relative paths that stay outside and look-alike folders', () => {
    expect(
      check({
        'src/a.ts': lines(
          `import { x } from './rewards/thing.ts'`,
          `import { y } from '../shared/rewards-old/a.ts'`,
          `import { z } from '@shared/rewardsx'`
        )
      })
    ).toEqual([])
  })

  it('lets files inside shared/rewards import their siblings', () => {
    expect(
      check({
        'shared/rewards/index.ts': `export { key } from '@shared/rewards/internal/registry/keys.ts'`,
        'shared/rewards/internal/a.ts': `import { b } from './b.ts'`
      })
    ).toEqual([])
  })

  it('ignores non-source files', () => {
    expect(
      check({ 'docs/a.md': `import { x } from '@shared/rewards/internal/engine.ts'` })
    ).toEqual([])
  })
})

describe('reward-engine-public-surface', () => {
  const check = (files) =>
    createSandbox({ files, checks: ['reward-engine-public-surface'] }).runCheck(
      'reward-engine-public-surface'
    )

  const barrel = lines(
    `export type { Grant, Paid as Paid } from './types.ts'`,
    `export { isRewardKey, type RewardKey, key as key } from './keys.ts'`,
    `export const MAX = 100`,
    `export function plan() {}`
  )

  it('passes when the barrel matches the declaration', () => {
    expect(
      check({
        'shared/rewards/index.ts': barrel,
        'shared/rewards/public-api.txt': 'Grant\nPaid\nisRewardKey\nRewardKey\nkey\nMAX\nplan\n'
      })
    ).toEqual([])
  })

  it('flags an export missing from the declaration at its line', () => {
    const violations = check({
      'shared/rewards/index.ts': `${barrel}\nexport const { evaluate, bucketsFor } = engine`,
      'shared/rewards/public-api.txt': 'Grant\nPaid\nisRewardKey\nRewardKey\nkey\nMAX\nplan\n'
    })
    expect(violations.map(({ message }) => message)).toEqual([
      `'evaluate' is exported but not listed in shared/rewards/public-api.txt.`,
      `'bucketsFor' is exported but not listed in shared/rewards/public-api.txt.`
    ])
    expect(where(violations)).toEqual(['shared/rewards/index.ts:5', 'shared/rewards/index.ts:5'])
  })

  it('flags a declared name the barrel no longer exports', () => {
    expect(
      where(
        check({
          'shared/rewards/index.ts': barrel,
          'shared/rewards/public-api.txt':
            'Grant\nPaid\nisRewardKey\nRewardKey\nkey\nMAX\nplan\nEVENTS\n'
        })
      )
    ).toEqual(['shared/rewards/public-api.txt:1'])
  })

  it('flags a renamed export by its public name', () => {
    const violations = check({
      'shared/rewards/index.ts': `export { internalPlan as plan } from './x.ts'`,
      'shared/rewards/public-api.txt': 'internalPlan\n'
    })
    expect(violations.map(({ message }) => message.split(' ')[0])).toEqual([
      `'plan'`,
      `'internalPlan'`
    ])
  })

  it('flags star and default exports', () => {
    expect(
      where(
        check({
          'shared/rewards/index.ts': lines(`export * from './x.ts'`, `export default 1`),
          'shared/rewards/public-api.txt': ''
        })
      )
    ).toEqual(['shared/rewards/index.ts:1', 'shared/rewards/index.ts:2'])
  })

  it('treats a missing declaration as an empty surface', () => {
    expect(where(check({ 'shared/rewards/index.ts': `export const a = 1` }))).toEqual([
      'shared/rewards/index.ts:1'
    ])
  })
})
