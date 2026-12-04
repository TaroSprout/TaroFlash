import { isAwardFact } from './session-facts'
import { draftQueue, indexDecks } from './deck-index'
import { answerOf, type PromptEffect } from './session-prompts'
import type { FlingEffect, SfxEffect } from './session-effects'
import type {
  AwardEffect,
  LoadoutWaitEffect,
  PromptAnswer,
  SessionSettlement,
  StudyEffect
} from './session-types'
import type { SaveReviewVars } from '@/api/reviews'
import type { SessionBootstrap, SessionPorts, StudyPorts } from './session-ports'

type InteractionEffect = FlingEffect | SfxEffect | PromptEffect

export type RunnerEffect = StudyEffect | AwardEffect | InteractionEffect | LoadoutWaitEffect

export type RunnerReport = SessionSettlement

export type SessionRunner = {
  run: (effects: readonly RunnerEffect[]) => void
  dispose: () => void
}

const INTERACTION_KINDS: ReadonlySet<RunnerEffect['kind']> = new Set([
  'fling',
  'sfx',
  'confirm-delete',
  'pick-move-target'
])

type EffectOf<K extends StudyEffect['kind']> = Extract<StudyEffect, { kind: K }>

export function createSessionRunner(
  ports: StudyPorts,
  onReport: (event: RunnerReport) => void
): SessionRunner {
  const cancels = new Set<() => void>()
  const loads = createSessionLoader(ports, report)
  const writes = createCardWriter(ports, report)
  const interactions = createInteractions(ports, report)
  const save = reviewSaverOf(ports, report)
  let disposed = false

  function report(event: RunnerReport) {
    if (!disposed) onReport(event)
  }

  function run(effects: readonly RunnerEffect[]) {
    for (const effect of effects) runEffect(effect)
  }

  function runEffect(effect: RunnerEffect) {
    if (isAwardFact(effect)) return payOut(ports, effect)
    if (isInteractionEffect(effect)) return interactions.run(effect)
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
    if (effect.kind === 'await-loadout') return awaitLoadout()
  }

  function awaitLoadout() {
    void ports.rewards.loadoutSettled().then(() => report({ type: 'loadout-settled' }))
  }

  function retry() {
    report({ type: 'retried' })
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
    disposed = true
    for (const cancel of cancels) cancel()
    cancels.clear()
  }

  return { run, dispose }
}

function payOut(ports: SessionPorts, effect: AwardEffect) {
  if (effect.kind === 'spend-charges') return ports.rewards.spend(effect)

  ports.rewards.award(effect)
}

function isInteractionEffect(effect: RunnerEffect): effect is InteractionEffect {
  return INTERACTION_KINDS.has(effect.kind)
}

function createInteractions(ports: StudyPorts, report: (answer: PromptAnswer) => void) {
  function run(effect: InteractionEffect) {
    if (effect.kind === 'fling') return ports.card.fling(effect.grade)
    if (effect.kind === 'sfx') return ports.sfx(effect.id)

    ask(effect)
  }

  function ask(prompt: PromptEffect) {
    void answerOf(ports.prompts, prompt).then((answer) => {
      if (answer) report(answer)
    })
  }

  return { run }
}

function reviewSaverOf(ports: SessionPorts, report: (event: SessionSettlement) => void) {
  return function save(vars: SaveReviewVars) {
    ports.api.saveReview(vars).then((outcome) => {
      const roll = outcome === 'failed' ? ports.random.next() : 0

      report({ type: 'save-settled', card_id: vars.card_id, outcome, roll })
    })
  }
}

function createSessionLoader(ports: SessionPorts, report: (event: SessionSettlement) => void) {
  function fetchBootstrap({ attempt, deck_ids }: EffectOf<'fetch-bootstrap'>) {
    ports.api.fetchBootstrap(deck_ids).then(
      (bootstrap) => {
        const loaded = bootstrapLoaded(attempt, bootstrap)

        report(loaded)
      },
      () => report({ type: 'load-failed', attempt })
    )
  }

  function bootstrapLoaded(
    attempt: number,
    { decks, cards, top_up }: SessionBootstrap
  ): SessionSettlement {
    const index = indexDecks(decks)
    const ordering = ports.prefs.ordering()
    const at = ports.clock.now()
    const queue = draftQueue(cards, top_up, index, ordering, () => ports.random.next(), at)
    const session_id = ports.random.uuid()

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

  function restoreLoaded(attempt: number, cards: Card[], roll_count: number): SessionSettlement {
    const rolls = Array.from({ length: roll_count }, () => ports.random.next())
    const at = ports.clock.now()

    return { type: 'restore-loaded', attempt, cards, rolls, at }
  }

  return { fetchBootstrap, fetchCards }
}

function createCardWriter(ports: SessionPorts, report: (event: SessionSettlement) => void) {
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
