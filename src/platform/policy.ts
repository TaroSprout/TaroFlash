import { runtime, type Runtime } from './runtime'

export type Policy = { payments: 'in-app' | 'website' }

const POLICIES: Record<Runtime, Policy> = {
  browser: { payments: 'in-app' },
  installed: { payments: 'in-app' },
  app: { payments: 'website' } // The App Store forbids in-app card checkout, so pay on the website.
}

export const policy: Policy = POLICIES[runtime()]
