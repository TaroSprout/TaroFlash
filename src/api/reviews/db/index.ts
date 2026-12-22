import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { FRESH_RUN } from '@/utils/run/defaults'
import { knownMoons, type AwardableMoonKey } from '@shared/moons'
import type { ReviewLog } from 'ts-fsrs'
import type { ReviewPlay, RoundResult, Run, RunRound, SwipeSignals } from '@type/study-session'

type RunRow = Pick<Run, 'stage' | 'tier' | 'moons'>

type RoundRow = { round_stage: number; round_score: number; round_target: number }

export type RecordRoundVars = { session_id: string; round: RoundResult }

export type ChooseMoonVars = { session_id: string; moon: AwardableMoonKey }

export type SaveReviewVars = {
  card_id: number
  deck_id: string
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

export async function chooseMoon({ session_id, moon }: ChooseMoonVars): Promise<void> {
  const { error } = await supabase.rpc('choose_moon', { p_session_id: session_id, p_moon: moon })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }
}

export async function fetchRun(): Promise<Run> {
  const run = await fetchRunRow()

  if (!run) return FRESH_RUN
  if (run.stage === 1) return { ...run, rounds: [] }

  const rounds = await fetchRunRounds(run.stage - 1)

  return { ...run, rounds }
}

async function fetchRunRow(): Promise<RunRow | null> {
  const { data, error } = await supabase.from('runs').select('stage, tier, moons').maybeSingle()

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  return data && { ...data, moons: knownMoons(data.moons) }
}

async function fetchRunRounds(limit: number): Promise<RunRound[]> {
  const { data, error } = await supabase
    .from('study_sessions')
    .select('round_stage, round_score, round_target, round_cleared')
    .not('round_stage', 'is', null)
    .order('round_recorded_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  return runRoundsOf(data ?? [])
}

function runRoundsOf(rows: readonly RoundRow[]): RunRound[] {
  const start = rows.findIndex((row) => row.round_stage === 1)
  const run_rows = start === -1 ? rows : rows.slice(0, start + 1)
  const rounds = run_rows.map(runRoundOf)

  return rounds.sort((left, right) => left.stage - right.stage)
}

function runRoundOf({ round_stage, round_score, round_target }: RoundRow): RunRound {
  return { stage: round_stage, score: round_score, target: round_target }
}

export async function resetDeckReviews(deck_id: string): Promise<void> {
  const { error } = await supabase.rpc('reset_deck_reviews', { p_deck_id: deck_id })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }
}
