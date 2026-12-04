import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox, lines } from './sandbox.js'

afterEach(cleanupSandboxes)

const DIR = 'supabase/schemas/85_rewards'

const SHARED = {
  'shared/items/index.ts': "export const newCardItem = { key: 'new_card', max: 10 }",
  'shared/powerups/index.ts': lines(
    "import { newCardItem } from '@shared/items'",
    'export const LOADOUT_SLOTS = 3',
    'export const STARTER_CHARGES = 1',
    "export const POWER_UPS = [{ item: newCardItem }, { item: { key: 'long_held' } }]"
  ),
  'shared/rewards/study.ts': lines(
    "import { LOADOUT_SLOTS } from '@shared/powerups'",
    "export const STUDY_REWARDS = [{ key: 'study.session_score', slots: LOADOUT_SLOTS }]"
  ),
  'shared/rewards/index.ts': lines(
    "import { STUDY_REWARDS } from '@shared/rewards/study.ts'",
    "export const REWARDS = [...STUDY_REWARDS, { key: 'study.streak' }]"
  )
}

const sql = ({
  keys = "'new_card', 'long_held'",
  limits = [3, 3],
  table = 3,
  starter = 1,
  rewards = "('study.session_score'), ('study.streak')"
} = {}) => ({
  [`${DIR}/power_up_keys.sql`]: `  SELECT ARRAY[${keys}]::text[];`,
  [`${DIR}/set_loadout.sql`]: limits.map((limit) => `  IF v_length <= ${limit} THEN`).join('\n'),
  [`${DIR}/00_tables.sql`]: `    CONSTRAINT loadouts_keys_check CHECK (cardinality(keys) <= ${table})`,
  [`${DIR}/grant_starter_items.sql`]: `  SELECT NEW.id, s.item_key, ${starter}, 'starter'`,
  [`${DIR}/award_paperclips.sql`]: lines(
    '    JOIN (',
    `      VALUES ${rewards}`,
    '    ) AS r(rule_key) ON r.rule_key = a.rule_key'
  )
})

const check = (overrides) =>
  createSandbox({
    files: { ...SHARED, ...sql(overrides) },
    checks: ['server-key-lists']
  }).runCheck('server-key-lists')

describe('server-key-lists', () => {
  it('passes when every SQL site matches shared/', () => {
    expect(check()).toEqual([])
  })

  it('flags a power-up key missing from power_up_keys()', () => {
    expect(check({ keys: "'new_card', 'reprieve'" })).toEqual([
      {
        file: `${DIR}/power_up_keys.sql`,
        line: 1,
        message:
          'power_up_keys() array is out of sync with POWER_UPS: missing long_held; extra reprieve'
      }
    ])
  })

  it('flags each set_loadout limit that differs from LOADOUT_SLOTS', () => {
    expect(check({ limits: [3, 4] })).toEqual([
      {
        file: `${DIR}/set_loadout.sql`,
        line: 2,
        message: 'set_loadout length limit hard-codes 4, but LOADOUT_SLOTS is 3'
      }
    ])
  })

  it('flags a set_loadout limit that no longer matches the pattern twice', () => {
    expect(check({ limits: [3] })).toEqual([
      {
        file: `${DIR}/set_loadout.sql`,
        line: 1,
        message:
          "Expected 2 set_loadout length limit, found 1; update this check's pattern if the SQL was restructured"
      }
    ])
  })

  it('flags the loadouts table constraint', () => {
    expect(check({ table: 5 })[0].message).toBe(
      'loadouts_keys_check limit hard-codes 5, but LOADOUT_SLOTS is 3'
    )
  })

  it('flags a starter grant that differs from STARTER_CHARGES', () => {
    expect(check({ starter: 2 })[0].message).toBe(
      'grant_starter_items starter grant hard-codes 2, but STARTER_CHARGES is 1'
    )
  })

  it('flags a reward key missing from award_paperclips', () => {
    expect(check({ rewards: "('study.session_score')" })[0].message).toBe(
      'award_paperclips VALUES key list is out of sync with REWARDS: missing study.streak'
    )
  })

  it('flags a missing schema file as an unmatched site', () => {
    const { [`${DIR}/grant_starter_items.sql`]: _omitted, ...rest } = sql()
    const result = createSandbox({
      files: { ...SHARED, ...rest },
      checks: ['server-key-lists']
    }).runCheck('server-key-lists')

    expect(result.map(({ file }) => file)).toEqual([`${DIR}/grant_starter_items.sql`])
  })
})
