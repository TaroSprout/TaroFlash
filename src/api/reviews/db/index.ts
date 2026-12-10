import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { FRESH_RUN } from '@/utils/run/defaults'
import type { ReviewLog } from 'ts-fsrs'
import type { ReviewPlay, RoundResult, Run, SwipeSignals } from '@type/study-session'

export type RecordRoundVars = { session_id: string; round: RoundResult }

export type SaveReviewVars = {
  card_id: number
  deck_id: number
  card: Review
  log: ReviewLog
  play: ReviewPlay | null
  session_id: string
}

export async function saveReview({
  card_id,
  card,
  log,
  play,
  session_id
}: SaveReviewVars): Promise<void> {
  const play_signals = playSignalsOf(play)
  const { error } = await supabase.rpc('save_review', {
    p_card_id: card_id,
    p_session_id: session_id,

    // Current FSRS card state → reviews
    p_card: {
      due: card.due,
      stability: card.stability,
      difficulty: card.difficulty,
      elapsed_days: card.elapsed_days,
      scheduled_days: card.scheduled_days,
      reps: card.reps,
      lapses: card.lapses,
      last_review: card.last_review ?? null,
      state: card.state,
      learning_steps: card.learning_steps ?? null
    },

    // Review event → review_logs
    p_log: {
      rating: log.rating,
      state: log.state,
      due: log.due,
      stability: log.stability,
      difficulty: log.difficulty,
      scheduled_days: log.scheduled_days,
      review: log.review,
      ...play_signals
    }
  })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }
}

const NO_SWIPE_SIGNALS = {
  swipe_crossed_fail: null,
  swipe_velocity: null,
  swipe_straightness: null
}

const NO_PLAY_SIGNALS = {
  think_ms: null,
  answer_ms: null,
  flip_backs: null,
  help_used: null,
  ...NO_SWIPE_SIGNALS
}

function playSignalsOf(play: ReviewPlay | null) {
  if (!play) return NO_PLAY_SIGNALS

  const swipe = swipeSignalsOf(play.swipe)
  const answer_ms = play.answer_ms === null ? null : Math.round(play.answer_ms)

  return {
    think_ms: Math.round(play.think_ms),
    answer_ms,
    flip_backs: play.flip_backs,
    help_used: play.help_used,
    ...swipe
  }
}

function swipeSignalsOf(swipe: SwipeSignals | null) {
  if (!swipe) return NO_SWIPE_SIGNALS

  return {
    swipe_crossed_fail: swipe.crossed_fail,
    swipe_velocity: swipe.velocity,
    swipe_straightness: swipe.straightness
  }
}

export async function closeStudySession(session_id: string): Promise<void> {
  const { error } = await supabase.rpc('close_study_session', { p_session_id: session_id })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }
}

export async function recordRound({ session_id, round }: RecordRoundVars): Promise<void> {
  const { error } = await supabase.rpc('record_round', {
    p_session_id: session_id,
    p_target: round.target,
    p_score: round.score,
    p_cleared: round.cleared
  })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }
}

export async function fetchRun(): Promise<Run> {
  const { data, error } = await supabase.from('runs').select('stage, tier').maybeSingle()

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  return data ?? FRESH_RUN
}

export async function resetDeckReviews(deck_id: number): Promise<void> {
  const { error } = await supabase.rpc('reset_deck_reviews', { p_deck_id: deck_id })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }
}
