import { computed } from 'vue'
import { useMemberStore } from '@/stores/member'
import { useCapabilities } from '@/api/capabilities'

/**
 * Capability checks for the current member.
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
  const { isLive } = useCapabilities()

  const useProFeature = computed(() => member.plan === 'paid')

  const useCardImages = computed(() => member.plan === 'paid')

  // Re-enforced server-side by can_read_lesson_audio() across the four audio
  // edge functions; this gate is UX.
  const useAudioReader = computed(() => isLive('audio_reader', false) && member.role === 'admin')

  // Admin-only, no moderator or local-dev carve-out — changing a capability changes
  // production behavior for every member. Re-enforced server-side by
  // can_manage_capabilities(); this gate is UX.
  const manageCapabilities = computed(() => member.role === 'admin')

  // Open to any signed-in member in a local dev build, so a solo developer can
  // exercise moderation without seeding a role. Re-enforced server-side by
  // can_moderate_feedback() — a local developer without the role still can't write.
  const moderateFeedback = computed(
    () => member.role === 'admin' || member.role === 'moderator' || import.meta.env.DEV
  )

  return {
    useProFeature,
    useCardImages,
    useAudioReader,
    manageCapabilities,
    moderateFeedback
  }
}
