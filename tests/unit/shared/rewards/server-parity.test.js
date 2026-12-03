import { describe, test, expect } from 'vite-plus/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bankedClips, REWARDS, sessionScore, sessionScoreOccasion } from '@shared/rewards'

const SQL = readFileSync(
  resolve(process.cwd(), 'supabase/schemas/85_rewards/award_paperclips.sql'),
  'utf-8'
)

function ceilingRows() {
  const rows = [...SQL.matchAll(/\('([a-z_.]+)',\s*([0-9.]+)::numeric\)/g)]

  return rows.map(([, key, rate]) => [key, Number(rate)])
}

function occasionPattern() {
  const match = SQL.match(/a\.occasion ~ '([^']+)'/)

  return match ? new RegExp(match[1]) : undefined
}

describe('award_paperclips ceiling', () => {
  const rows = ceilingRows()

  test('lists exactly one row per reward', () => {
    const keys = rows.map(([key]) => key)

    expect(keys).toHaveLength(REWARDS.length)
    expect(keys).toEqual(expect.arrayContaining(REWARDS.map(({ key }) => key)))
  })

  test("pays the session score at the client's rate per pass", () => {
    expect(new Map(rows).get(sessionScore.key)).toBe(sessionScore.clips_per_pass)
  })
})

describe('award_paperclips occasion', () => {
  const pattern = occasionPattern()

  test('is found in the function', () => {
    expect(pattern).toBeInstanceOf(RegExp)
  })

  test('accepts the session score occasion', () => {
    expect(pattern.test(sessionScoreOccasion(crypto.randomUUID()))).toBe(true)
  })

  test('reads the session id back from the second part', () => {
    const session_id = crypto.randomUUID()

    expect(sessionScoreOccasion(session_id).split(':')[1]).toBe(session_id)
  })
})

describe('banking under the server ceiling', () => {
  test('fortune starts no higher than one, which the ceiling does not know about', () => {
    expect(sessionScore.base_fortune).toBeLessThanOrEqual(1)
  })

  test.each([1, 4, 5, 13, 100])('%i full-weight passes bank within the ceiling', (passes) => {
    const base = passes * sessionScore.clips_per_pass
    const banked = bankedClips({ base, fortune: sessionScore.base_fortune })

    expect(banked).toBeLessThanOrEqual(Math.floor(sessionScore.clips_per_pass * passes))
  })
})
