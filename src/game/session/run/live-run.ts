import type { Random } from '@/utils/shuffle'
import { openSession, step, type SessionInput } from '../machine'
import { runAfter } from './climb'
import { dealFrom } from './deal'
import type { DealInput, LiveRun, RoundDeal, Run, RunInput, RunStep } from './types'

export function openLiveRun(run: Run, deal: RoundDeal): LiveRun {
  const round = dealFrom(run, deal)
  const session = openSession(round)

  return { run, session, next_run: null }
}

export function stepRun(live: LiveRun, input: RunInput, random: Random = Math.random): RunStep {
  return input.type === 'deal' ? dealNext(live, input) : playOn(live, input, random)
}

function dealNext(live: LiveRun, { cards, now }: DealInput): RunStep {
  const { phase } = live.session

  if (phase !== 'ended' && phase !== 'left') return { live, effects: [] }

  const run = live.next_run ?? live.run
  const dealt = openLiveRun(run, { cards, now })

  return { live: dealt, effects: [] }
}

function playOn(live: LiveRun, input: SessionInput, random: Random): RunStep {
  const { session, effects } = step(live.session, input)

  if (session === live.session) return { live, effects }

  const next_run = session.phase === 'ended' ? runAfter(live.run, session.result, random) : null

  return { live: { ...live, session, next_run }, effects }
}
