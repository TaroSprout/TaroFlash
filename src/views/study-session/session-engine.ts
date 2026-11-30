import type { Grade } from 'ts-fsrs'
import { isAwardEffect } from './session-rewards'
import { isAwardFact, type SessionFact } from './session-facts'
import { scheduleGrade } from './session-grading'
import { activeCardOf } from './session-progress'
import { draftQueue, indexDecks } from './deck-index'
import { UNOPENED } from './session-boot'
import { reduce } from './study-session'
import type { SessionEvent, SessionTransition, StudyEffect, StudySession } from './session-types'
import type { SaveReviewVars } from '@/api/reviews'
import type { SessionBootstrap, SessionPorts } from './session-ports'

export type SessionCommand =
  | { type: 'open' }
  | { type: 'retry' }
  | { type: 'start' }
  | { type: 'grade'; rating: Grade }
  | { type: 'leave' }
  | { type: 'exit' }
  | { type: 'save-card'; card_id: number; values: Partial<Card> }
  | { type: 'delete-cards'; card_ids: number[] }
  | { type: 'card-removed'; card_id: number }

export type SessionListener = (session: StudySession, facts: readonly SessionFact[]) => void

export type StudySessionEngine = {
  getState: () => StudySession
  subscribe: (listener: SessionListener) => () => void
  dispatch: (command: SessionCommand) => void
  rewarding: () => boolean
  dispose: () => void
}

type SessionInput = { deck_ids: number[] }

type SessionRunner = {
  run: (effects: readonly StudyEffect[]) => void
  dispose: () => void
}

type EffectOf<K extends StudyEffect['kind']> = Extract<StudyEffect, { kind: K }>

export function createStudySession(
  { deck_ids }: SessionInput,
  ports: SessionPorts
): StudySessionEngine {
  const listeners = new Set<SessionListener>()
  const runner = createSessionRunner(ports, report)
  let state: StudySession = UNOPENED
  let disposed = false

  function getState() {
    return state
  }

  function subscribe(listener: SessionListener) {
    listeners.add(listener)

    return () => {
      listeners.delete(listener)
    }
  }

  function dispatch(command: SessionCommand) {
    const event = eventOf(state, command)

    if (event) report(event)
  }

  function eventOf(current: StudySession, command: SessionCommand): SessionEvent | undefined {
    if (command.type === 'open') return { type: 'opened', deck_ids, stored: ports.storage.read() }
    if (command.type === 'retry') return { type: 'retried' }
    if (command.type === 'start') return { type: 'started' }
    if (command.type === 'leave') return { type: 'left' }
    if (command.type === 'exit') return { type: 'exited' }
    if (command.type === 'grade') return gradedEvent(current, command.rating, ports.clock)
    if (command.type === 'save-card') return { ...command, type: 'card-save-requested' }
    if (command.type === 'delete-cards') return { ...command, type: 'delete-requested' }

    return command
  }

  function report(event: SessionEvent) {
    if (disposed) return

    const reduced = reduce(state, event)
    const next = gateRewards(reduced)
    const heard = next.state !== state || next.facts.length > 0
    state = next.state

    if (heard) for (const listener of listeners) listener(state, next.facts)

    runner.run(next.effects)
  }

  function rewarding() {
    return ports.rewards.enabled()
  }

  function gateRewards(next: SessionTransition): SessionTransition {
    if (rewarding()) return next

    const facts = next.facts.filter((fact) => !isAwardFact(fact))
    const effects = next.effects.filter((effect) => !isAwardEffect(effect))

    return { ...next, facts, effects }
  }

  function dispose() {
    disposed = true
    listeners.clear()
    runner.dispose()
  }

  return { getState, subscribe, dispatch, rewarding, dispose }
}

function gradedEvent(
  session: StudySession,
  rating: Grade,
  clock: SessionPorts['clock']
): SessionEvent | undefined {
  const card = activeCardOf(session)

  if (!card || session.status !== 'live') return undefined

  const scheduler = indexDecks(session.decks).schedulerFor(card.deck_id)
  const now = clock.now()
  const scheduled = scheduleGrade(card, scheduler, rating, now)

  return { type: 'graded', scheduled }
}

function createSessionRunner(
  ports: SessionPorts,
  report: (event: SessionEvent) => void
): SessionRunner {
  const cancels = new Set<() => void>()
  const loads = createSessionLoader(ports, report)
  const writes = createCardWriter(ports, report)

  function run(effects: readonly StudyEffect[]) {
    for (const effect of effects) runEffect(effect)
  }

  function runEffect(effect: StudyEffect) {
    if (isAwardEffect(effect)) return ports.rewards.award(effect)
    if (effect.kind === 'fetch-bootstrap') return loads.fetchBootstrap(effect)
    if (effect.kind === 'fetch-cards') return loads.fetchCards(effect)
    if (effect.kind === 'save') return save(effect.vars)
    if (effect.kind === 'notify-save-failed') return ports.notices.saveFailed()
    if (effect.kind === 'hold') return hold(effect.ms)
    if (effect.kind === 'flush') return ports.api.flushDeckReviews(effect.deck_ids)
    if (effect.kind === 'close') return close(effect.session_id)
    if (effect.kind === 'persist') return ports.storage.write(effect.snapshot)
    if (effect.kind === 'clear-snapshot') return ports.storage.clear()
    if (effect.kind === 'notify-load-failed') return ports.notices.loadFailed(retry)
    if (effect.kind === 'exit') return ports.host.exit()
    if (effect.kind === 'save-card') return writes.saveCard(effect)
    if (effect.kind === 'delete-cards') return writes.deleteCards(effect.cards)
  }

  function retry() {
    report({ type: 'retried' })
  }

  function save(vars: SaveReviewVars) {
    ports.api.saveReview(vars).then((outcome) => {
      const roll = outcome === 'failed' ? ports.random.next() : 0

      report({ type: 'save-settled', card_id: vars.card_id, outcome, roll })
    })
  }

  function hold(ms: number) {
    const cancel = ports.clock.after(ms, () => {
      cancels.delete(cancel)
      report({ type: 'hold-expired' })
    })

    cancels.add(cancel)
  }

  function close(session_id: string) {
    ports.api
      .closeSession(session_id)
      .then(() => report({ type: 'close-confirmed' }))
      .catch(() => undefined)
  }

  function dispose() {
    for (const cancel of cancels) cancel()
    cancels.clear()
  }

  return { run, dispose }
}

function createSessionLoader(ports: SessionPorts, report: (event: SessionEvent) => void) {
  function fetchBootstrap({ attempt, deck_ids }: EffectOf<'fetch-bootstrap'>) {
    ports.api.fetchBootstrap(deck_ids).then(
      (bootstrap) => {
        const loaded = bootstrapLoaded(attempt, bootstrap)

        report(loaded)
      },
      () => report({ type: 'load-failed', attempt })
    )
  }

  function bootstrapLoaded(attempt: number, { decks, cards }: SessionBootstrap): SessionEvent {
    const index = indexDecks(decks)
    const ordering = ports.prefs.ordering()
    const queue = draftQueue(cards, index, ordering, () => ports.random.next())
    const session_id = ports.random.uuid()
    const at = ports.clock.now()

    return { type: 'bootstrap-loaded', attempt, decks, draft: { session_id, ...queue }, at }
  }

  function fetchCards({ attempt, card_ids, roll_count }: EffectOf<'fetch-cards'>) {
    ports.api.fetchCards(card_ids).then(
      (cards) => {
        const loaded = restoreLoaded(attempt, cards, roll_count)

        report(loaded)
      },
      () => report({ type: 'load-failed', attempt })
    )
  }

  function restoreLoaded(attempt: number, cards: Card[], roll_count: number): SessionEvent {
    const rolls = Array.from({ length: roll_count }, () => ports.random.next())
    const at = ports.clock.now()

    return { type: 'restore-loaded', attempt, cards, rolls, at }
  }

  return { fetchBootstrap, fetchCards }
}

function createCardWriter(ports: SessionPorts, report: (event: SessionEvent) => void) {
  function saveCard({ card, values }: EffectOf<'save-card'>) {
    function settle(ok: boolean) {
      report({ type: 'card-save-settled', card_id: card.id, values, ok })
    }

    function fail() {
      ports.notices.cardSaveFailed()
      settle(false)
    }

    ports.api.saveCard(card, values).then(() => settle(true), fail)
  }

  function deleteCards(cards: Card[]) {
    const card_ids = cards.map((card) => card.id)

    function settle(ok: boolean) {
      report({ type: 'delete-settled', card_ids, ok })
    }

    function fail() {
      ports.notices.deleteFailed()
      settle(false)
    }

    ports.api.deleteCards(cards).then(() => settle(true), fail)
  }

  return { saveCard, deleteCards }
}
