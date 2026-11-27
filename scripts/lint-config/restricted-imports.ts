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
      "Same-folder siblings may use './x.ts'; anything outside the folder goes through '@shared/' with the explicit '.ts' path, e.g. '@shared/rewards/study.ts'."
  }
]

const REWARDS_BARREL_MESSAGE =
  "The '@shared/rewards' barrel imports every reward declaration, so importing it from inside shared/rewards/ creates a cycle. Import the specific module instead, e.g. './define.ts'."

const REWARDS_RESTRICTED_IMPORT_PATHS = [
  ...RESTRICTED_IMPORT_PATHS,
  { name: '@shared/rewards', message: REWARDS_BARREL_MESSAGE },
  { name: '@shared/rewards/index.ts', message: REWARDS_BARREL_MESSAGE }
]

export const rootRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: RESTRICTED_IMPORT_PATTERNS
}

export const testRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: RESTRICTED_IMPORT_PATTERNS
}

export const sharedRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: SHARED_IMPORT_PATTERNS
}

export const sharedRewardsRestrictedImports = {
  paths: REWARDS_RESTRICTED_IMPORT_PATHS,
  patterns: SHARED_IMPORT_PATTERNS
}

export const sharedRewardsRootRestrictedImports = {
  paths: REWARDS_RESTRICTED_IMPORT_PATHS,
  patterns: [
    ...SHARED_IMPORT_PATTERNS,
    { regex: '^\\./index(\\.ts)?$', message: REWARDS_BARREL_MESSAGE }
  ]
}
