import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'

let planRef
let roleRef
let audioReaderLive

vi.mock('@/api/capabilities', () => ({
  useCapabilities: () => ({
    isLive: (key, fallback) => ({ audio_reader: audioReaderLive })[key] ?? fallback
  })
}))

vi.mock('@/stores/member', async () => {
  const { ref } = await vi.importActual('vue')
  planRef = ref(null)
  roleRef = ref(null)
  return {
    useMemberStore: () => ({
      get plan() {
        return planRef.value
      },
      get role() {
        return roleRef.value
      }
    })
  }
})

const { useCan } = await import('@/composables/can')

describe('useCan', () => {
  beforeEach(() => {
    planRef.value = null
    roleRef.value = null
    audioReaderLive = true
  })

  describe('useProFeature', () => {
    test('true when plan is paid', () => {
      planRef.value = 'paid'
      expect(useCan().useProFeature.value).toBe(true)
    })

    test('false when plan is free', () => {
      planRef.value = 'free'
      expect(useCan().useProFeature.value).toBe(false)
    })

    test('false when plan is unset', () => {
      expect(useCan().useProFeature.value).toBe(false)
    })

    test('reactively updates when plan changes', () => {
      const can = useCan()
      planRef.value = 'free'
      expect(can.useProFeature.value).toBe(false)
      planRef.value = 'paid'
      expect(can.useProFeature.value).toBe(true)
    })
  })

  describe('useCardImages', () => {
    test('true when plan is paid', () => {
      planRef.value = 'paid'
      expect(useCan().useCardImages.value).toBe(true)
    })

    test('false when plan is free', () => {
      planRef.value = 'free'
      expect(useCan().useCardImages.value).toBe(false)
    })

    test('false when plan is undefined', () => {
      planRef.value = null
      expect(useCan().useCardImages.value).toBe(false)
    })

    test('is a ComputedRef that re-evaluates when plan changes', () => {
      const can = useCan()
      planRef.value = 'free'
      expect(can.useCardImages.value).toBe(false)
      planRef.value = 'paid'
      expect(can.useCardImages.value).toBe(true)
      planRef.value = 'free'
      expect(can.useCardImages.value).toBe(false)
    })
  })

  describe('useAudioReader', () => {
    test('true when member role is admin and the audio_reader capability is live', () => {
      roleRef.value = 'admin'
      audioReaderLive = true
      expect(useCan().useAudioReader.value).toBe(true)
    })

    test('false when member role is not admin', () => {
      roleRef.value = 'member'
      expect(useCan().useAudioReader.value).toBe(false)
    })

    test('false when member role is null', () => {
      roleRef.value = null
      expect(useCan().useAudioReader.value).toBe(false)
    })

    test('false for an admin when the audio_reader capability is not live', () => {
      roleRef.value = 'admin'
      audioReaderLive = false
      expect(useCan().useAudioReader.value).toBe(false)
    })

    test('is a ComputedRef that re-evaluates when role changes', () => {
      const can = useCan()
      roleRef.value = 'member'
      expect(can.useAudioReader.value).toBe(false)
      roleRef.value = 'admin'
      expect(can.useAudioReader.value).toBe(true)
      roleRef.value = 'member'
      expect(can.useAudioReader.value).toBe(false)
    })
  })

  describe('manageCapabilities', () => {
    afterEach(() => {
      vi.unstubAllEnvs()
    })

    test('true when member role is admin', () => {
      roleRef.value = 'admin'
      expect(useCan().manageCapabilities.value).toBe(true)
    })

    test('false when member role is moderator', () => {
      roleRef.value = 'moderator'
      expect(useCan().manageCapabilities.value).toBe(false)
    })

    test('false when member role is null', () => {
      roleRef.value = null
      expect(useCan().manageCapabilities.value).toBe(false)
    })

    test('false for a moderator even under the DEV-mode carve-out moderateFeedback grants', () => {
      vi.stubEnv('DEV', true)
      roleRef.value = 'moderator'
      expect(useCan().manageCapabilities.value).toBe(false)
    })

    test('false for any signed-in member under DEV mode, unlike moderateFeedback', () => {
      vi.stubEnv('DEV', true)
      roleRef.value = 'member'
      expect(useCan().manageCapabilities.value).toBe(false)
    })
  })

  describe('moderateFeedback', () => {
    afterEach(() => {
      vi.unstubAllEnvs()
    })

    test('true when member role is admin', () => {
      vi.stubEnv('DEV', false)
      roleRef.value = 'admin'
      expect(useCan().moderateFeedback.value).toBe(true)
    })

    test('true when member role is moderator', () => {
      vi.stubEnv('DEV', false)
      roleRef.value = 'moderator'
      expect(useCan().moderateFeedback.value).toBe(true)
    })

    test('false for every other role', () => {
      vi.stubEnv('DEV', false)
      roleRef.value = 'member'
      expect(useCan().moderateFeedback.value).toBe(false)
      roleRef.value = null
      expect(useCan().moderateFeedback.value).toBe(false)
    })

    test('true regardless of role when running a local dev build', () => {
      vi.stubEnv('DEV', true)
      roleRef.value = 'member'
      expect(useCan().moderateFeedback.value).toBe(true)
      roleRef.value = null
      expect(useCan().moderateFeedback.value).toBe(true)
    })
  })
})
