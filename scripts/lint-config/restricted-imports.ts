const REWARDS_LAYERS = ['keys', 'events', 'payouts', 'rules', 'engine', 'contract'] as const

const REWARDS_ENTRYPOINT_MESSAGE =
  "Import another shared/rewards layer through its index.ts entrypoint, e.g. '@shared/rewards/rules/index.ts', never its internal files."

const rewardsEntrypointPatterns = (layers: readonly string[]) =>
  layers.map((layer) => ({
    group: [`@shared/rewards/${layer}/**`, `!@shared/rewards/${layer}/index.ts`],
    message: REWARDS_ENTRYPOINT_MESSAGE
  }))

const RESTRICTED_IMPORT_PATHS = [
  { name: 'vite', message: "Import from 'vite-plus' instead." },
  { name: 'vitest', message: "Import from 'vite-plus/test' instead." }
]

const RESTRICTED_IMPORT_PATTERNS = [
  { group: ['vitest/*'], message: "Import from 'vite-plus/test/*' instead." }
]

const SHARED_IMPORT_PATTERNS = [
  ...RESTRICTED_IMPORT_PATTERNS,
  {
    regex: '^\\.\\./',
    message:
      "Same-folder siblings may use './x.ts'; anything outside the folder goes through '@shared/' with the explicit '.ts' path, e.g. '@shared/rewards/keys/reward-keys.ts'."
  }
]

const REWARDS_BARREL_MESSAGE =
  "The '@shared/rewards' barrel imports the engine and rules, so importing it from inside shared/rewards/ creates a cycle. Import the specific module or sub-barrel instead, e.g. '@shared/rewards/events/registry.ts'."

const REWARDS_RESTRICTED_IMPORT_PATHS = [
  ...RESTRICTED_IMPORT_PATHS,
  { name: '@shared/rewards', message: REWARDS_BARREL_MESSAGE },
  { name: '@shared/rewards/index.ts', message: REWARDS_BARREL_MESSAGE }
]

export const rootRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: [...RESTRICTED_IMPORT_PATTERNS, ...rewardsEntrypointPatterns(REWARDS_LAYERS)]
}

export const testRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: RESTRICTED_IMPORT_PATTERNS
}

export const sharedRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: [...SHARED_IMPORT_PATTERNS, ...rewardsEntrypointPatterns(REWARDS_LAYERS)]
}

export const sharedRewardsRestrictedImports = {
  paths: REWARDS_RESTRICTED_IMPORT_PATHS,
  patterns: [...SHARED_IMPORT_PATTERNS, ...rewardsEntrypointPatterns(REWARDS_LAYERS)]
}

export const sharedRewardsRootRestrictedImports = {
  paths: REWARDS_RESTRICTED_IMPORT_PATHS,
  patterns: [
    ...SHARED_IMPORT_PATTERNS,
    ...rewardsEntrypointPatterns(REWARDS_LAYERS),
    { regex: '^\\./index(\\.ts)?$', message: REWARDS_BARREL_MESSAGE }
  ]
}

const REWARDS_LAYER_MESSAGE =
  'shared/rewards layers import only downward: keys → events → payouts → rules → engine → contract. Move the shared piece into a lower layer instead.'

export const sharedRewardsLayerRestrictedImports = Object.fromEntries(
  REWARDS_LAYERS.map((layer, index) => [
    layer,
    {
      paths: REWARDS_RESTRICTED_IMPORT_PATHS,
      patterns: [
        ...SHARED_IMPORT_PATTERNS,
        ...REWARDS_LAYERS.slice(index + 1).map((later) => ({
          regex: `^@shared/rewards/${later}/`,
          message: REWARDS_LAYER_MESSAGE
        })),
        ...rewardsEntrypointPatterns(REWARDS_LAYERS.filter((other) => other !== layer))
      ]
    }
  ])
)
