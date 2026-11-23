<script setup lang="ts">
import { useThemeStatusBarText } from '@/composables/ui'
import { useSessionStore } from '@/stores/session'
import { onMounted, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { useSignupModal } from './signup/signup-modal'
import { useResetPasswordModal } from './reset-password/reset-password-modal'
import { captureReturnDestination } from '@/composables/return-destination'
import { provideWelcomeLayout } from './welcome-layout'
import Splash from './splash/index.vue'
import SectionFeatures from './section-features/index.vue'
import SectionPricing from './section-pricing/index.vue'
import SectionRoadmap from './section-roadmap/index.vue'
import WelcomeFooter from '@/views/welcome/welcome-footer.vue'
import { LayoutFrame, provideColumn } from '@/layout-context'

const session = useSessionStore()
const route = useRoute()
const { open: openSignup } = useSignupModal()
const resetPasswordModal = useResetPasswordModal()
const features = useTemplateRef('features')
const roadmap = useTemplateRef('roadmap')
const content_area = useTemplateRef<HTMLElement>('content_area')

const column = provideColumn(content_area, 'content')

provideWelcomeLayout(column)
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
  <layout-frame data-testid="welcome">
    <main
      ref="content_area"
      data-testid="welcome__content"
      data-column="content"
      class="w-full pl-(--content-start) pr-(--content-end) [--welcome-bleed-end:var(--content-end)] dock-lane-app:[--welcome-bleed-end:calc(var(--content-end)-var(--dock-lane-width))] *:-ml-(--content-start) *:-mr-(--welcome-bleed-end)"
    >
      <splash :signup="openSignup" :see-more="scrollToContent" />
      <section-features ref="features" :see-roadmap="scrollToRoadmap" />
      <section-pricing />
      <section-roadmap ref="roadmap" />
      <welcome-footer />
    </main>
  </layout-frame>
</template>
