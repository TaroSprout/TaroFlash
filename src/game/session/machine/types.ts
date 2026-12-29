import type { RoundResult } from '@type/study-session'
import type { Answer, Round } from '../round'

export type CardFace = Readonly<{ side: 'prompt' | 'answer'; revealed: boolean }>

export type RoundEnding = 'played-out' | 'stopped'

export type Session =
  | Readonly<{ phase: 'dealt'; round: Round }>
  | Readonly<{ phase: 'studying'; round: Round; face: CardFace }>
  | Readonly<{ phase: 'ended'; round: Round; ending: RoundEnding; result: RoundResult }>
  | Readonly<{ phase: 'left'; round: Round }>

export type AnswerInput = Readonly<Answer & { type: 'answer' }>

export type SessionInput = Readonly<{ type: 'start' | 'flip' | 'leave' }> | AnswerInput

export type SessionEffect =
  | Readonly<Answer & { kind: 'save-review' }>
  | Readonly<RoundResult & { kind: 'record-round' }>

export type SessionStep = Readonly<{ session: Session; effects: readonly SessionEffect[] }>
