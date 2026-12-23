// `features` drives all plan-feature surfaces (welcome screen, signup, settings upsell).
// `upgradeHighlight` marks features shown in the settings upgrade teaser.

export type PlanFeature = {
  key: string
  ok?: boolean
  count?: number | null
  upgradeHighlight?: boolean
}

export type PlanConfig = {
  displayName: string
  monthlyPriceUsd: number | null
  features: PlanFeature[]
}

export const PLANS: Record<MemberPlan, PlanConfig> = {
  free: {
    displayName: 'Pocket Player',
    monthlyPriceUsd: null,
    features: [
      { key: 'deck-images' },
      { key: 'review-history', count: 1 },
      { key: 'no-card-images', ok: false }
    ]
  },
  paid: {
    displayName: 'Deck Builder',
    monthlyPriceUsd: 8,
    features: [
      { key: 'all-free-features' },
      { key: 'card-images', upgradeHighlight: true },
      { key: 'review-history', upgradeHighlight: true },
      { key: 'cancel-anytime' }
    ]
  }
}
