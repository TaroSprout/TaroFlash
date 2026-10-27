import { runtime, type Runtime } from './runtime'

export type Policy = { payments: 'in-app' | 'website' }

const POLICIES: Record<Runtime, Policy> = {
  browser: { payments: 'in-app' },
  installed: { payments: 'in-app' },
  app: { payments: 'website' }
}

export const policy: Policy = POLICIES[runtime()]
