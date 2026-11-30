import { computed } from 'vue'
import { useMemberStore } from '@/stores/member'
import { useMemberDeckCountQuery } from '@/api/decks'
import { useCapabilities } from '@/api/capabilities'

/**
 * Capability checks for the current member.
 *
 * Every capability is a ComputedRef so templates and computeds downstream
 * re-evaluate automatically when member/plan/deck-count state changes.
 *
 * Name capabilities by the feature, not by the role that currently has access.
 *
 *   Bad:  `can.administrate`  — implies "because they're an admin"
 *   Good: `can.manageUsers`   — implies "because they need to manage users"
 *
 * When a policy changes (e.g. paid users should now export analytics), edit
 * the single line in this file — every call site picks up the new behavior
 * automatically.
 */
export function useCan() {
  const member = useMemberStore()
  const deckCount = useMemberDeckCountQuery()
  const { isLive } = useCapabilities()

  const useProFeature = computed(() => member.plan === 'paid')

  const createDeck = computed(() => {
    const limit = member.deck_limit
    const count = deckCount.data.value ?? 0
    return limit === null || count < limit
  })

  const useCardImages = computed(() => member.plan === 'paid')

  // Re-enforced server-side by can_read_lesson_audio() across the four audio
  // edge functions; this gate is UX.
  const useAudioReader = computed(() => isLive('audio_reader', false) && member.role === 'admin')

  // Admin-only, no moderator or local-dev carve-out — changing a capability changes
  // production behavior for every member. Re-enforced server-side by
  // can_manage_capabilities(); this gate is UX.
  const useShop = computed(() => isLive('session_rewards', false))

  const manageCapabilities = computed(() => member.role === 'admin')

  // Open to any signed-in member in a local dev build, so a solo developer can
  // exercise moderation without seeding a role. Re-enforced server-side by
  // can_moderate_feedback() — a local developer without the role still can't write.
  const moderateFeedback = computed(
    () => member.role === 'admin' || member.role === 'moderator' || import.meta.env.DEV
  )

  /**
   * True when a deck currently at `count` cards has room for `adding` more
   * under the member's plan cap. Takes params (not a ComputedRef) since the
   * cap is evaluated per-deck, against a live count the caller supplies.
   */
  function addCards(count: number, adding = 1): boolean {
    const limit = member.cards_per_deck_limit
    return limit === null || count + adding <= limit
  }

  return {
    useProFeature,
    createDeck,
    useCardImages,
    useAudioReader,
    useShop,
    manageCapabilities,
    moderateFeedback,
    addCards
  }
}
