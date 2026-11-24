import type { EventOf } from '@shared/rewards/registry/events.ts'
import { key } from '@shared/rewards/registry/keys.ts'
import { defineRule } from '@shared/rewards/rules/define.ts'
import type { Award } from '@shared/rewards/types.ts'
import { firstPasses } from '@shared/rewards/selectors/study.ts'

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
