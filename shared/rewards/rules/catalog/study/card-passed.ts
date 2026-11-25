import type { EventOf } from '@shared/rewards/events/index.ts'
import { key } from '@shared/rewards/keys/index.ts'
import { defineRule, type Award } from '@shared/rewards/rules/rule.ts'
import { firstPasses, sessionBucket } from './parts.ts'

const CARD_PASSED_AMOUNT = 200

function cardPassAward({ payload }: EventOf<'card.rated'>): Award {
  const occasion = key('cardPass', { session: payload.session_id, card: payload.card_id })

  return { occasion, amount: CARD_PASSED_AMOUNT }
}

function applyCardPassed(events: EventOf<'card.rated'>[]): Award[] {
  return firstPasses(events).map(cardPassAward)
}

export const cardPassedRule = defineRule({
  key: 'study.card_passed',
  triggers: ['card.rated'],
  inputs: ['card.rated'],
  bucket: sessionBucket,
  apply: applyCardPassed
})
