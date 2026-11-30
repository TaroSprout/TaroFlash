import { activeCardOf } from './session-progress'
import type { SessionFact } from './session-facts'
import type { SessionArrival } from './presenter-effects'

export type PreviewAt = { card_id: number; at: Date }

type PreviewArrival = Pick<SessionArrival, 'session' | 'facts' | 'at'>

export function previewOn(
  preview_at: PreviewAt | null,
  { session, facts, at }: PreviewArrival
): PreviewAt | null {
  const active = activeCardOf(session)

  if (!active) return null
  if (preview_at?.card_id === active.id && !isServed(facts, active.id)) return preview_at

  return { card_id: active.id, at }
}

function isServed(facts: readonly SessionFact[], card_id: number): boolean {
  return facts.some((fact) => fact.kind === 'card-served' && fact.card_id === card_id)
}
