import type { ShallowRef } from 'vue'
import { useNoticeStore } from '@/stores/notice-store'
import { useReviewSaver } from './review-saver'
import type { SaveReviewVars } from '@/api/reviews'
import type { CardReviewResult } from '@type/study-session'
import type { StudyCard } from './session-engine'

type ReviewLedgerDeps = {
  cards: ShallowRef<StudyCard[]>
  results: ShallowRef<CardReviewResult[]>
  onChange: () => void
}

export function useReviewLedger({ cards, results, onChange }: ReviewLedgerDeps) {
  const notice = useNoticeStore()

  const saver = useReviewSaver()

  const _in_flight = new Set<Promise<void>>()

  function hasInFlight() {
    return _in_flight.size > 0
  }

  function persist(card_id: number, vars: SaveReviewVars): Promise<void> {
    const promise = saver.save(vars).then((outcome) => {
      if (outcome === 'saved') _confirmSave(card_id)
      else _failSave(card_id)
    })

    _in_flight.add(promise)
    void promise.finally(() => _in_flight.delete(promise))

    return promise
  }

  function settle(timeout: number): Promise<unknown> {
    let timer: ReturnType<typeof setTimeout>
    const timed_out = new Promise((resolve) => (timer = setTimeout(resolve, timeout)))
    const all_settled = Promise.allSettled(_in_flight)

    return Promise.race([all_settled, timed_out]).finally(() => clearTimeout(timer))
  }

  function failPending() {
    for (const card of cards.value) {
      if (card.state === 'pending') _failSave(card.id)
    }
  }

  function _confirmSave(card_id: number) {
    const card = cards.value.find((c) => c.id === card_id)

    if (!card || card.state !== 'pending') return

    card.state = 'saved'
    onChange()
  }

  function _failSave(card_id: number) {
    const card = cards.value.find((c) => c.id === card_id)

    if (!card || card.state !== 'pending') return

    card.state = 'failed'
    results.value = results.value.filter((r) => r.card_id !== card_id)
    onChange()
    notice.error('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
  }

  function durableResults(): CardReviewResult[] {
    const saved_cards = cards.value.filter((c) => c.state === 'saved')
    const saved_card_ids = saved_cards.map((c) => c.id)
    const saved_ids = new Set(saved_card_ids)

    return results.value.filter((r) => saved_ids.has(r.card_id))
  }

  return { hasInFlight, persist, settle, failPending, durableResults }
}
