import { isAwardFact } from './session-facts'
import { draftQueue, indexDecks } from './deck-index'
import { answerOf, type PromptEffect } from './session-prompts'
import { createSessionLifecycle } from './runner-lifecycle'
import type { FlingEffect, ScoreEffect, SfxEffect } from './session-effects'
import type {
  AwardEffect,
  LoadoutWaitEffect,
  PromptAnswer,
  RoundEffect,
  SessionSettlement,
  StudyEffect
} from './session-types'
import type { SaveReviewVars } from '@/api/reviews'
import type { SessionBootstrap, SessionPorts, StudyPorts } from './session-ports'

type InteractionEffect = FlingEffect | SfxEffect | ScoreEffect | PromptEffect

export type RunnerEffect = StudyEffect | AwardEffect | InteractionEffect | LoadoutWaitEffect

export type RunnerReport = SessionSettlement

export type SessionRunner = {
  run: (effects: readonly RunnerEffect[]) => void
  dispose: () => void
}

const INTERACTION_KINDS: ReadonlySet<RunnerEffect['kind']> = new Set([
  'fling',
  'sfx',
  'play-score',
  'confirm-delete',
  'pick-move-target'
])

type EffectOf<K extends StudyEffect['kind']> = Extract<StudyEffect, { kind: K }>

type RewardEffect = AwardEffect | EffectOf<'roll-power-up'>

export function createSessionRunner(
  ports: StudyPorts,
  onReport: (event: RunnerReport) => void
): SessionRunner {
  const lifecycle = createSessionLifecycle(ports, report)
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
    if (isRewardEffect(effect)) return runRewardEffect(ports, effect, report)
    if (isInteractionEffect(effect)) return interactions.run(effect)
    if (effect.kind === 'fetch-bootstrap') return loads.fetchBootstrap(effect)
    if (effect.kind === 'fetch-cards') return loads.fetchCards(effect)
    if (effect.kind === 'save') return save(effect.vars)
    if (effect.kind === 'notify-save-failed') return ports.notices.saveFailed()
    if (effect.kind === 'hold') return lifecycle.hold(effect.ms)
    if (effect.kind === 'flush') return ports.api.flushDeckReviews(effect.deck_ids)
    if (effect.kind === 'close') return lifecycle.close(effect.session_id)
    if (effect.kind === 'record-round') return recordRound(ports, effect)
    if (effect.kind === 'persist') return ports.storage.write(effect.snapshot)
    if (effect.kind === 'clear-snapshot') return ports.storage.clear()
    if (effect.kind === 'notify-load-failed') return ports.notices.loadFailed(lifecycle.retry)
    if (effect.kind === 'exit') return ports.host.exit()
    if (effect.kind === 'warm-covers') return ports.covers.warm(effect.paths)
    if (effect.kind === 'save-card') return writes.saveCard(effect)
    if (effect.kind === 'delete-cards') return writes.deleteCards(effect.cards)
    if (effect.kind === 'await-loadout') return lifecycle.awaitLoadout()
  }

  function dispose() {
    disposed = true
    lifecycle.dispose()
  }

  return { run, dispose }
}

function isRewardEffect(effect: RunnerEffect): effect is RewardEffect {
  return isAwardFact(effect) || effect.kind === 'roll-power-up'
}

function runRewardEffect(
  ports: SessionPorts,
  effect: RewardEffect,
  report: (event: SessionSettlement) => void
) {
  if (effect.kind === 'roll-power-up') return rollPowerUp(ports, effect, report)
  if (effect.kind === 'spend-charges') return ports.rewards.spend(effect)
  if (effect.kind === 'spend-play') return ports.rewards.play(effect)

  ports.rewards.award(effect)
}

function recordRound(ports: SessionPorts, effect: RoundEffect) {
  ports.api.recordRound(effect).catch(() => undefined)
}

function rollPowerUp(
  ports: SessionPorts,
  { key, card_id, count }: EffectOf<'roll-power-up'>,
  report: (event: SessionSettlement) => void
) {
  const rolls = rollsOf(ports, count)

  report({ type: 'power-up-rolled', key, card_id, rolls })
}

function rollsOf(ports: SessionPorts, count: number): number[] {
  return Array.from({ length: count }, () => ports.random.next())
}

function isInteractionEffect(effect: RunnerEffect): effect is InteractionEffect {
  return INTERACTION_KINDS.has(effect.kind)
}

function createInteractions(ports: StudyPorts, report: (answer: PromptAnswer) => void) {
  function run(effect: InteractionEffect) {
    if (effect.kind === 'fling') return ports.card.fling(effect.grade)
    if (effect.kind === 'sfx') return ports.sfx(effect.id)
    if (effect.kind === 'play-score') return ports.score.play(effect.play)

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
      report({ type: 'save-settled', card_id: vars.card_id, outcome })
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
    { decks, cards, top_up, run }: SessionBootstrap
  ): SessionSettlement {
    const index = indexDecks(decks)
    const at = ports.clock.now()
    const queue = draftQueue(cards, top_up, index, () => ports.random.next(), at)
    const session_id = ports.random.uuid()

    const draft = { session_id, ...queue, tier: run.tier }

    return { type: 'bootstrap-loaded', attempt, decks, draft, at }
  }

  function fetchCards({ attempt, card_ids }: EffectOf<'fetch-cards'>) {
    ports.api.fetchCards(card_ids).then(
      (cards) => {
        const loaded = restoreLoaded(attempt, cards)

        report(loaded)
      },
      () => report({ type: 'load-failed', attempt })
    )
  }

  function restoreLoaded(attempt: number, cards: Card[]): SessionSettlement {
    const at = ports.clock.now()

    return { type: 'restore-loaded', attempt, cards, at }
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
