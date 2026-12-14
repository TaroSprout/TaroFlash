import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox, lines } from './sandbox.js'

afterEach(cleanupSandboxes)

const DIR = 'supabase/schemas/85_rewards'
const CHOOSE_MOON = 'supabase/schemas/60_reviews/choose_moon.sql'

const SHARED = {
  'shared/items/index.ts': lines(
    "export const beginnersLuckItem = { key: 'beginners_luck', max: 10 }",
    "export const ITEMS = [beginnersLuckItem, { key: 'steady_hand', max: 5 }]"
  ),
  'shared/powerups/index.ts': lines(
    "import { beginnersLuckItem } from '@shared/items'",
    'export const LOADOUT_SLOTS = 3',
    "export const SLOTTED_POWER_UPS = [{ item: beginnersLuckItem }, { item: { key: 'steady_hand' } }]",
    "export const POWER_UPS = [...SLOTTED_POWER_UPS, { item: { key: 'draw_again' } }]"
  ),
  'shared/rewards/study.ts': lines(
    "import { LOADOUT_SLOTS } from '@shared/powerups'",
    "export const STUDY_REWARDS = [{ key: 'study.session_score', slots: LOADOUT_SLOTS }]"
  ),
  'shared/rewards/index.ts': lines(
    "import { STUDY_REWARDS } from '@shared/rewards/study.ts'",
    "export const REWARDS = [...STUDY_REWARDS, { key: 'study.streak' }]"
  ),
  'shared/moons/index.ts':
    "export const AWARDABLE_MOONS = [{ key: 'new_moon' }, { key: 'eclipse' }]"
}

const sql = ({
  keys = "'beginners_luck', 'steady_hand', 'draw_again'",
  slotted = "'beginners_luck', 'steady_hand'",
  limits = [3, 3],
  table = 3,
  rewards = "('study.session_score'), ('study.streak')",
  caps = "('beginners_luck', 10), ('steady_hand', 5)",
  moons = "'new_moon', 'eclipse'"
} = {}) => ({
  [`${DIR}/power_up_keys.sql`]: `  SELECT ARRAY[${keys}]::text[];`,
  [`${DIR}/slotted_power_up_keys.sql`]: `  SELECT ARRAY[${slotted}]::text[];`,
  [`${DIR}/set_loadout.sql`]: limits.map((limit) => `  IF v_length <= ${limit} THEN`).join('\n'),
  [`${DIR}/00_tables.sql`]: `    CONSTRAINT loadouts_keys_check CHECK (cardinality(keys) <= ${table})`,
  [`${DIR}/award_paperclips.sql`]: lines(
    '    JOIN (',
    `      VALUES ${rewards}`,
    '    ) AS r(rule_key) ON r.rule_key = a.rule_key'
  ),
  [`${DIR}/item_max.sql`]: lines('    FROM (', `      VALUES ${caps}`, '    ) AS m(item_key, cap)'),
  [CHOOSE_MOON]: `  IF p_moon <> ALL (ARRAY[${moons}]) THEN`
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
    expect(check({ keys: "'beginners_luck', 'draw_again', 'redemption'" })).toEqual([
      {
        file: `${DIR}/power_up_keys.sql`,
        line: 1,
        message:
          'power_up_keys() array is out of sync with POWER_UPS: missing steady_hand; extra redemption'
      }
    ])
  })

  it('flags a hand power-up listed in slotted_power_up_keys()', () => {
    expect(check({ slotted: "'beginners_luck', 'steady_hand', 'draw_again'" })).toEqual([
      {
        file: `${DIR}/slotted_power_up_keys.sql`,
        line: 1,
        message:
          'slotted_power_up_keys() array is out of sync with SLOTTED_POWER_UPS: extra draw_again'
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

  it('flags a reward key missing from award_paperclips', () => {
    expect(check({ rewards: "('study.session_score')" })[0].message).toBe(
      'award_paperclips VALUES key list is out of sync with REWARDS: missing study.streak'
    )
  })

  it('flags an item missing from item_max', () => {
    expect(check({ caps: "('beginners_luck', 10)" })).toEqual([
      {
        file: `${DIR}/item_max.sql`,
        line: 2,
        message: 'item_max() VALUES cap list is out of sync with ITEMS: missing steady_hand'
      }
    ])
  })

  it('flags an item_max cap that differs from its item max', () => {
    expect(check({ caps: "('beginners_luck', 10), ('steady_hand', 9)" })[0].message).toBe(
      'item_max() VALUES cap list is out of sync with ITEMS: steady_hand is 9, not 5'
    )
  })

  it.each([
    ['a moon missing from', "'new_moon'", 'missing eclipse'],
    ['an extra blue moon in', "'new_moon', 'eclipse', 'blue_moon'", 'extra blue_moon']
  ])('flags %s choose_moon', (_case, moons, difference) => {
    expect(check({ moons })).toEqual([
      {
        file: CHOOSE_MOON,
        line: 1,
        message: `choose_moon awardable moon array is out of sync with AWARDABLE_MOONS: ${difference}`
      }
    ])
  })

  it('flags a missing schema file as an unmatched site', () => {
    const { [`${DIR}/power_up_keys.sql`]: _omitted, ...rest } = sql()
    const result = createSandbox({
      files: { ...SHARED, ...rest },
      checks: ['server-key-lists']
    }).runCheck('server-key-lists')

    expect(result.map(({ file }) => file)).toEqual([`${DIR}/power_up_keys.sql`])
  })
})
