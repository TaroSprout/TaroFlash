import { useNoticeStore } from '@/stores/notice-store'
import { useReviewSaver, type SaveOutcome } from './review-saver'
import {
  closeConfirmed,
  holdExpired,
  type SessionEffect,
  type SessionRecord,
  type SessionStep
} from '../session-record'
import { saveConfirmed, saveFailed } from '../session-grading'
import { isAwardEffect, type AwardEffect } from '../session-rewards'
import {
  useCloseStudySessionMutation,
  useFlushDeckReviews,
  type SaveReviewVars
} from '@/api/reviews'

export const SUMMARY_HOLD_MS = 1000

type SessionEffectsDeps = {
  dispatch: (step: SessionStep) => void
  record: () => SessionRecord | null
  award: (effect: AwardEffect) => void
  announce: (effect: AwardEffect) => void
}

export function useSessionEffects({ dispatch, record, award, announce }: SessionEffectsDeps) {
  const notice = useNoticeStore()

  const saver = useReviewSaver()
  const flushDeckReviews = useFlushDeckReviews()
  const closeSession = useCloseStudySessionMutation()

  function run(effects: readonly SessionEffect[]): Promise<void> | undefined {
    let saving: Promise<void> | undefined

    for (const effect of effects) {
      if (effect.kind === 'save') saving = save(effect.vars)
      if (effect.kind === 'notify-save-failed') notifySaveFailed()
      if (effect.kind === 'hold') hold()
      if (effect.kind === 'flush') flush()
      if (effect.kind === 'close') close()
      if (isAwardEffect(effect)) reward(effect)
    }

    return saving
  }

  function reward(effect: AwardEffect) {
    award(effect)
    announce(effect)
  }

  function save(vars: SaveReviewVars): Promise<void> {
    return saver.save(vars).then((outcome) => settleSave(vars.card_id, outcome))
  }

  function settleSave(card_id: number, outcome: SaveOutcome) {
    if (outcome === 'saved') {
      dispatch((record) => saveConfirmed(record, card_id))
      return
    }

    const roll = Math.random()

    dispatch((record) => saveFailed(record, card_id, roll))
  }

  function hold() {
    setTimeout(() => dispatch(holdExpired), SUMMARY_HOLD_MS)
  }

  function flush() {
    const current = record()

    if (current) flushDeckReviews(current.deck_ids)
  }

  function close() {
    const current = record()

    if (!current) return

    closeSession
      .mutateAsync(current.session_id)
      .then(() => dispatch(closeConfirmed))
      .catch(() => undefined)
  }

  function notifySaveFailed() {
    notice.error('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
  }

  return { run }
}
