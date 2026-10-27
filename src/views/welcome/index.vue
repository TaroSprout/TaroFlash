<script setup lang="ts">
import { useThemeStatusBarText } from '@/composables/ui/theme-status-bar-text'
import { useSessionStore } from '@/stores/session'
import { computed, onMounted, useTemplateRef } from 'vue'
import { mockVariant } from '@loom/studio'
import { useRoute } from 'vue-router'
import { useSignupModal } from './signup/signup-modal'
import { useResetPasswordModal } from './reset-password/reset-password-modal'
import { captureReturnDestination } from '@/composables/auth/return-destination'
import { provideWelcomeLayout } from './welcome-layout'
import Splash from './splash/index.vue'
import SectionFeatures from './section-features/index.vue'
import SectionPricing from './section-pricing/index.vue'
import SectionRoadmap from './section-roadmap/index.vue'
import WelcomeFooter from '@/views/welcome/welcome-footer.vue'
import AppSignIn from './app-sign-in/index.vue'

const session = useSessionStore()
const route = useRoute()
const { open: openSignup } = useSignupModal()
const resetPasswordModal = useResetPasswordModal()
const features = useTemplateRef('features')
const roadmap = useTemplateRef('roadmap')

const page = computed(() =>
  mockVariant(
    'welcome-page',
    { 'As is': 'marketing', 'App sign-in': 'app-sign-in' },
    {
      label: 'Welcome page',
      group: 'App sign-in',
      notes: {
        'App sign-in': 'The installed app opens on a sign-in screen instead of the marketing page'
      }
    }
  )
)

provideWelcomeLayout()
useThemeStatusBarText()

// A recovery mount returns early — captureReturnDestination only runs for a normal signed-out visit.
onMounted(async () => {
  if (await session.checkPasswordRecovery()) {
    resetPasswordModal.open()
    return
  }

  captureReturnDestination(route.query.next)
})

function scrollToContent() {
  features.value?.$el?.scrollIntoView({ behavior: 'smooth' })
}

function scrollToRoadmap() {
  roadmap.value?.$el?.scrollIntoView({ behavior: 'smooth' })
}
</script>

<template>
  <app-sign-in v-if="page === 'app-sign-in'" />
  <template v-else>
    <splash :signup="openSignup" :see-more="scrollToContent" />
    <section-features ref="features" :see-roadmap="scrollToRoadmap" />
    <section-pricing />
    <section-roadmap ref="roadmap" />
    <welcome-footer />
  </template>
</template>
