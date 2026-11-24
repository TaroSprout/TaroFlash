import type { EventOf } from '@shared/rewards/internal/registry/events.ts'
import { key } from '@shared/rewards/internal/registry/keys.ts'
import { defineRule } from '@shared/rewards/internal/rules/define.ts'
import type { Award } from '@shared/rewards/types.ts'
import { firstPasses } from '@shared/rewards/internal/selectors/study.ts'

export const CARD_PASSED_AMOUNT = 200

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
  bucket: ({ session_id }) => key('session', { session: session_id }),
  apply: applyCardPassed
})
