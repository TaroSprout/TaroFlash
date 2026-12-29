import { answerCard, currentCard, slotPowerUps, standingOf, type Round } from '../round'
import type {
  AnswerInput,
  CardFace,
  RoundEnding,
  Session,
  SessionEffect,
  SessionInput,
  SessionStep,
  SlotInput
} from './types'

const UNSEEN: CardFace = { side: 'prompt', revealed: false }

export function openSession(round: Round): Session {
  return { phase: 'dealt', round }
}

export function step(session: Session, input: SessionInput): SessionStep {
  switch (input.type) {
    case 'slot':
      return slot(session, input)
    case 'start':
      return start(session)
    case 'flip':
      return flip(session)
    case 'answer':
      return answer(session, input)
    case 'leave':
      return leave(session)
  }
}

function slot(session: Session, { loadout }: SlotInput): SessionStep {
  if (session.phase !== 'dealt') return quiet(session)

  const round = slotPowerUps(session.round, loadout)

  return quiet({ ...session, round })
}

function start(session: Session): SessionStep {
  if (session.phase !== 'dealt' || !currentCard(session.round)) return quiet(session)

  return showCard(session.round)
}

function flip(session: Session): SessionStep {
  if (session.phase !== 'studying') return quiet(session)

  const side = session.face.side === 'prompt' ? 'answer' : 'prompt'

  return quiet({ ...session, face: { side, revealed: true } })
}

function answer(session: Session, { card_id, passed }: AnswerInput): SessionStep {
  if (session.phase !== 'studying') return quiet(session)

  const round = answerCard(session.round, { card_id, passed })

  if (round === session.round) return quiet(session)

  const review: SessionEffect = { kind: 'save-review', card_id, passed }
  const next = currentCard(round) ? showCard(round) : endRound(round, 'played-out')

  return { session: next.session, effects: [review, ...next.effects] }
}

function leave(session: Session): SessionStep {
  if (session.phase === 'ended' || session.phase === 'left') return quiet(session)
  if (!isAttempted(session.round)) return quiet({ phase: 'left', round: session.round })

  return endRound(session.round, 'stopped')
}

function endRound(round: Round, ending: RoundEnding): SessionStep {
  const { target, score, reached } = standingOf(round)
  const result = { target, score, cleared: reached }

  return {
    session: { phase: 'ended', round, ending, result },
    effects: [{ kind: 'record-round', ...result }]
  }
}

function showCard(round: Round): SessionStep {
  return quiet({ phase: 'studying', round, face: UNSEEN })
}

function isAttempted({ history }: Round): boolean {
  return history.some(({ kind }) => kind === 'answer')
}

function quiet(session: Session): SessionStep {
  return { session, effects: [] }
}
