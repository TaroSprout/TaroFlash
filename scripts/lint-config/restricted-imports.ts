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

const FRAMEWORK_FREE_MESSAGE =
  'The study-session domain and machine run without Vue or Pinia so they stay pure and testable. Expose plain state and let a composable in views/study-session/composables bind it.'

const FRAMEWORK_FREE_PATHS = [
  ...RESTRICTED_IMPORT_PATHS,
  { name: 'vue', message: FRAMEWORK_FREE_MESSAGE },
  { name: 'pinia', message: FRAMEWORK_FREE_MESSAGE },
  { name: '@pinia/colada', message: FRAMEWORK_FREE_MESSAGE }
]

const NO_COMPONENTS_PATTERN = {
  group: ['@/components/*'],
  message:
    'The study-session domain and machine never import a component. Declare the type or value they need on their own side and let the view bind the two.'
}

const NO_SHELL_PATTERN = {
  group: ['../shell/*', '@/views/study-session/shell/*'],
  message:
    'The machine returns effects and never reaches the shell that runs them. Declare the effect type in machine-types.ts and let the runner consume it.'
}

const NO_SERVER_TRANSPORT_PATTERN = {
  group: ['@/api', '@/api/*'],
  message:
    'The sync layer never reaches the server transport, so it runs and tests without a network. Declare the call shape in src/sync/remote.ts and let the composable that starts sync pass the @/api function in.'
}

const NO_DEVICE_ENGINE_PATTERN = {
  group: ['@/composables/device-engine'],
  message:
    'Screens never hold the device engine, so every write goes through a named call that logs it for sync. Use the write hooks from @/composables/data (useDeckWrites, useCardWrites, useReviewWrites) instead.'
}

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

export const sessionDomainRestrictedImports = {
  paths: FRAMEWORK_FREE_PATHS,
  patterns: [...RESTRICTED_IMPORT_PATTERNS, NO_COMPONENTS_PATTERN]
}

export const sessionMachineRestrictedImports = {
  paths: FRAMEWORK_FREE_PATHS,
  patterns: [
    ...RESTRICTED_IMPORT_PATTERNS,
    NO_COMPONENTS_PATTERN,
    NO_SHELL_PATTERN,
    NO_DEVICE_ENGINE_PATTERN
  ]
}

export const syncRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: [...RESTRICTED_IMPORT_PATTERNS, NO_SERVER_TRANSPORT_PATTERN]
}

export const screenRestrictedImports = {
  paths: RESTRICTED_IMPORT_PATHS,
  patterns: [...RESTRICTED_IMPORT_PATTERNS, NO_DEVICE_ENGINE_PATTERN]
}
