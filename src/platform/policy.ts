import { runtime, type Runtime } from './runtime'

export type Policy = Record<never, never>

const POLICIES: Record<Runtime, Policy> = {
  browser: {},
  installed: {},
  app: {}
}

export const policy: Policy = POLICIES[runtime()]
