import type { Id } from '@shared/rewards/keys/index.ts'
import { payload } from '@shared/rewards/events/payload.ts'

type CardRatedPayload = {
  card_id: Id<'card'>
  session_id: Id<'session'>
  rating: number
  difficulty: number
}

type SessionFinishedPayload = {
  session_id: Id<'session'>
}

export const STUDY_EVENTS = {
  'card.rated': payload<CardRatedPayload>({
    card_id: 'id',
    session_id: 'id',
    rating: 'number',
    difficulty: 'number'
  }),
  'session.finished': payload<SessionFinishedPayload>({ session_id: 'id' })
}
