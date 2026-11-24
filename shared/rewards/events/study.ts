import type { Id } from '@shared/rewards/registry/ids.ts'
import { payload } from './payload.ts'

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
  'card.rated': payload<CardRatedPayload>(),
  'session.finished': payload<SessionFinishedPayload>()
}
