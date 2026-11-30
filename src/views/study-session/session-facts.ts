export type AwardFact =
  | { kind: 'award-pass-clip'; count: number; recover: boolean }
  | { kind: 'award-close-call'; ordinal: number; recover: boolean }
  | { kind: 'award-hot-streak'; recover: boolean }

export type SessionFact =
  | { kind: 'card-served'; card_id: number }
  | { kind: 'card-dropped'; card_id: number }
  | AwardFact

const AWARD_KINDS: readonly string[] = [
  'award-pass-clip',
  'award-close-call',
  'award-hot-streak'
] satisfies readonly AwardFact['kind'][]

export function isAwardFact(fact: SessionFact): fact is AwardFact {
  return AWARD_KINDS.includes(fact.kind)
}
