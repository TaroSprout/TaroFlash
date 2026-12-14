import { lineOf, readRepoFile } from '../files.ts'
import { importShared } from '../shared-modules.ts'
import type { GuardCheck, Violation } from '../types.ts'

const SCHEMA_DIR = 'supabase/schemas'

type PowerUpsModule = {
  POWER_UPS: readonly { item: { key: string } }[]
  SLOTTED_POWER_UPS: readonly { item: { key: string } }[]
  LOADOUT_SLOTS: number
}

type RewardsModule = {
  REWARDS: readonly { key: string }[]
}

type ItemsModule = {
  ITEMS: readonly { key: string; max: number }[]
}

type MoonsModule = {
  AWARDABLE_MOONS: readonly { key: string }[]
}

type CapListSpec = {
  file: string
  what: string
  pattern: RegExp
  constant: string
  items: ItemsModule['ITEMS']
}

type Site = {
  file: string
  what: string
  pattern: RegExp
  count: number
  mismatch: (captured: string) => string | null
}

function numberSite(
  file: string,
  what: string,
  pattern: RegExp,
  count: number,
  constant: string,
  value: number
): Site {
  return {
    file,
    what,
    pattern,
    count,
    mismatch: (captured) =>
      Number(captured) === value
        ? null
        : `${what} hard-codes ${captured}, but ${constant} is ${value}`
  }
}

function quotedKeys(text: string): string[] {
  return [...text.matchAll(/'([^']+)'/g)].map(([, key]) => key)
}

function keyListSite(
  file: string,
  what: string,
  pattern: RegExp,
  constant: string,
  keys: readonly string[]
): Site {
  return {
    file,
    what,
    pattern,
    count: 1,
    mismatch: (captured) => {
      const server = new Set(quotedKeys(captured))
      const missing = keys.filter((key) => !server.has(key))
      const extra = [...server].filter((key) => !keys.includes(key))
      if (missing.length === 0 && extra.length === 0) return null

      const parts = [
        missing.length ? `missing ${missing.join(', ')}` : null,
        extra.length ? `extra ${extra.join(', ')}` : null
      ].filter(Boolean)
      return `${what} is out of sync with ${constant}: ${parts.join('; ')}`
    }
  }
}

function cappedKeys(text: string): Map<string, number> {
  const pairs = [...text.matchAll(/\('([^']+)',\s*(\d+)\)/g)]

  return new Map(pairs.map(([, key, cap]) => [key, Number(cap)]))
}

function capListSite({ file, what, pattern, constant, items }: CapListSpec): Site {
  const keys = items.map(({ key }) => key)
  const keyList = keyListSite(file, what, pattern, constant, keys)

  return {
    ...keyList,
    mismatch: (captured) => {
      const keyMismatch = keyList.mismatch(captured)
      if (keyMismatch) return keyMismatch

      const server = cappedKeys(captured)
      const wrong = items.filter(({ key, max }) => server.get(key) !== max)
      if (wrong.length === 0) return null

      const parts = wrong.map(({ key, max }) => `${key} is ${server.get(key)}, not ${max}`)
      return `${what} is out of sync with ${constant}: ${parts.join('; ')}`
    }
  }
}

function readSchema(file: string): string {
  try {
    return readRepoFile(`${SCHEMA_DIR}/${file}`)
  } catch {
    return ''
  }
}

function siteViolations({ file, what, pattern, count, mismatch }: Site): Violation[] {
  const path = `${SCHEMA_DIR}/${file}`
  const text = readSchema(file)
  const matches = [...text.matchAll(pattern)]

  if (matches.length !== count) {
    return [
      {
        file: path,
        line: 1,
        message: `Expected ${count} ${what}, found ${matches.length}; update this check's pattern if the SQL was restructured`
      }
    ]
  }

  return matches.flatMap((match) => {
    const message = mismatch(match[1])
    return message ? [{ file: path, line: lineOf(text, match.index), message }] : []
  })
}

async function sites(): Promise<Site[]> {
  const { POWER_UPS, SLOTTED_POWER_UPS, LOADOUT_SLOTS } =
    await importShared<PowerUpsModule>('powerups')
  const { REWARDS } = await importShared<RewardsModule>('rewards')
  const { ITEMS } = await importShared<ItemsModule>('items')
  const { AWARDABLE_MOONS } = await importShared<MoonsModule>('moons')

  return [
    keyListSite(
      '85_rewards/power_up_keys.sql',
      'power_up_keys() array',
      /ARRAY\[([^\]]*)\]/g,
      'POWER_UPS',
      POWER_UPS.map(({ item }) => item.key)
    ),
    keyListSite(
      '85_rewards/slotted_power_up_keys.sql',
      'slotted_power_up_keys() array',
      /ARRAY\[([^\]]*)\]/g,
      'SLOTTED_POWER_UPS',
      SLOTTED_POWER_UPS.map(({ item }) => item.key)
    ),
    numberSite(
      '85_rewards/set_loadout.sql',
      'set_loadout length limit',
      /v_length <= (\d+)/g,
      2,
      'LOADOUT_SLOTS',
      LOADOUT_SLOTS
    ),
    numberSite(
      '85_rewards/00_tables.sql',
      'loadouts_keys_check limit',
      /loadouts_keys_check CHECK \(cardinality\(keys\) <= (\d+)\)/g,
      1,
      'LOADOUT_SLOTS',
      LOADOUT_SLOTS
    ),
    keyListSite(
      '85_rewards/award_paperclips.sql',
      'award_paperclips VALUES key list',
      /VALUES\s+((?:\('[^']+'\),?\s*)+)\)\s*AS r\(rule_key\)/g,
      'REWARDS',
      REWARDS.map(({ key }) => key)
    ),
    capListSite({
      file: '85_rewards/item_max.sql',
      what: 'item_max() VALUES cap list',
      pattern: /VALUES\s+((?:\('[^']+',\s*\d+\),?\s*)+)\)\s*AS m\(item_key, cap\)/g,
      constant: 'ITEMS',
      items: ITEMS
    }),
    keyListSite(
      '60_reviews/choose_moon.sql',
      'choose_moon awardable moon array',
      /ARRAY\[([^\]]*)\]/g,
      'AWARDABLE_MOONS',
      AWARDABLE_MOONS.map(({ key }) => key)
    )
  ]
}

const check: GuardCheck = {
  id: 'server-key-lists',
  description:
    'Power-up keys, slotted power-up keys, loadout size, reward keys, item caps, and awardable moons in the rewards and reviews SQL match shared/',
  why: 'Power-up keys, slotted power-up keys, loadout size, reward keys, item caps, and awardable moons are declared once in shared/, and SQL that drifts from them silently drops keys or enforces the wrong limit.',
  fix: "Change the SQL in supabase/schemas/85_rewards/ or supabase/schemas/60_reviews/ to match the shared constant, never the constant to match the SQL, then generate a migration with `supabase db diff -f <name>`; if the SQL was restructured, update this check's pattern rather than dropping the site.",
  run: async () => (await sites()).flatMap(siteViolations)
}

export default check
