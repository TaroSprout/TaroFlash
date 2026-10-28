<script setup lang="ts">
import { computed, ref } from 'vue'
import { mockVariant } from '@loom/studio'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiDivider from '@/components/ui-kit/divider.vue'
import DeckDesignPreview from '@/components/deck/deck-design-preview.vue'
import CardHand from './card-hand.vue'
import { useLoginActions } from '@/composables/auth/use-login-actions'
import { useLoginModal } from '../login/login-modal'
import { useSignupModal } from '../signup/signup-modal'
import { emitSfx } from '@/sfx/bus'

const { t } = useI18n()
const auth = useLoginActions()
const { open: openLogin } = useLoginModal()
const { open: openSignup } = useSignupModal()
const preview_side = ref<CardSide>('cover')

const layout = computed(() =>
  mockVariant(
    'app-sign-in-layout',
    { 'As is': 'stack', 'Wave split': 'wave', 'Wave split 2': 'wave-2' },
    {
      label: 'Sign-in layout',
      group: 'App sign-in',
      when: { 'welcome-page': 'App sign-in' },
      notes: {
        'Wave split':
          'Accent top with the wave edge holding the logo and deck; one primary button, Google and email side by side, log in as a link',
        'Wave split 2':
          'A fanned hand of real cards turning over, a small header wordmark and one hook line; the primary in ink, no divider'
      },
      from: { 'Wave split 2': 'Wave split' }
    }
  )
)

const preview_cover: DeckCover = {
  palette: 'red',
  pattern: 'endless-clouds',
  icon: 'logo'
}

const preview_attributes: DeckCardAttributes = {
  front: { horizontal_alignment: 'center', vertical_alignment: 'center' },
  back: { horizontal_alignment: 'center', vertical_alignment: 'center' }
}

function flipPreviewSide(side: CardSide) {
  preview_side.value = side
  emitSfx('nav.page-forward')
}
</script>

<template>
  <section
    v-if="layout === 'wave-2'"
    data-testid="app-sign-in"
    class="flex flex-col [@media(orientation:landscape)_and_(max-height:600px)]:flex-row w-full min-h-dvh bg-surface"
  >
    <div
      data-testid="app-sign-in__hero"
      data-palette="brand"
      class="relative isolate grow flex flex-col items-center gap-4 pt-safe-4 pb-14 px-safe-6 bg-(--color-accent) text-(--color-on-accent) wave-bottom-[30px] [@media(orientation:landscape)_and_(max-height:600px)]:flex-1 [@media(orientation:landscape)_and_(max-height:600px)]:justify-center [@media(orientation:landscape)_and_(max-height:600px)]:pb-safe-6 [--card-w-full:var(--card-w-xs)] [@media(min-height:800px)]:[--card-w-full:var(--card-w-sm)]"
    >
      <div
        data-testid="app-sign-in__hero-pattern"
        aria-hidden="true"
        class="absolute! inset-0 -z-1 pointer-events-none bgx-leaf bgx-size-32 bgx-opacity-5"
      />
      <div data-testid="app-sign-in__brand" class="flex items-center gap-1 min-h-9 text-3xl">
        <ui-icon src="logo" class="h-9" />
        <span>{{ t('app.title') }}</span>
      </div>

      <div
        data-testid="app-sign-in__showcase"
        class="grow flex flex-col items-center justify-center gap-8 [@media(orientation:landscape)_and_(max-height:600px)]:grow-0"
      >
        <card-hand class="[@media(orientation:landscape)_and_(max-height:600px)]:hidden" />
        <h1 class="text-3xl text-center text-balance max-w-80">
          {{ t('welcome-view.app-sign-in.hook-heading') }}
        </h1>
      </div>
    </div>

    <div
      data-testid="app-sign-in__actions"
      class="w-full max-w-100 mx-auto flex flex-col items-center gap-3 pt-8 pb-safe-6 px-safe-6 [@media(orientation:landscape)_and_(max-height:600px)]:self-center [@media(orientation:landscape)_and_(max-height:600px)]:pt-safe-6"
    >
      <ui-button
        size="xl"
        full-width
        icon-left="apple-logo"
        class="[--color-accent:var(--color-ink)] [--color-on-accent:var(--color-surface)]"
        data-testid="app-sign-in__apple"
      >
        {{ t('welcome-view.app-sign-in.apple-button') }}
      </ui-button>

      <div data-testid="app-sign-in__secondary-actions" class="w-full flex gap-3">
        <ui-button
          neutral
          size="xl"
          full-width
          icon-left="google-logo"
          data-testid="app-sign-in__google"
          @press="auth.submitOAuth('google')"
        >
          {{ t('welcome-view.app-sign-in.google-short-button') }}
        </ui-button>

        <ui-button
          neutral
          size="xl"
          full-width
          icon-left="account-circle-add"
          data-testid="app-sign-in__email"
          @press="openSignup()"
        >
          {{ t('welcome-view.app-sign-in.email-short-button') }}
        </ui-button>
      </div>

      <p data-testid="app-sign-in__login" class="flex items-center gap-1 pt-2 text-lg text-ink">
        {{ t('welcome-view.app-sign-in.login-prompt') }}
        <ui-button variant="ghost" size="lg" :fancy-hover="false" @press="openLogin()">
          {{ t('welcome-view.app-sign-in.login-link') }}
        </ui-button>
      </p>
    </div>
  </section>

  <section
    v-else-if="layout === 'wave'"
    data-testid="app-sign-in"
    class="flex flex-col [@media(orientation:landscape)_and_(max-height:600px)]:flex-row w-full min-h-dvh bg-surface"
  >
    <div
      data-testid="app-sign-in__hero"
      data-palette="brand"
      class="relative isolate grow flex flex-col items-center justify-center gap-6 pt-safe-10 pb-14 px-safe-6 bg-(--color-accent) text-(--color-on-accent) wave-bottom-[30px] [@media(orientation:landscape)_and_(max-height:600px)]:flex-1 [@media(orientation:landscape)_and_(max-height:600px)]:pb-safe-6 [--card-w-full:var(--card-w-xs)] [@media(min-height:800px)]:[--card-w-full:var(--card-w-sm)]"
    >
      <div
        data-testid="app-sign-in__hero-pattern"
        aria-hidden="true"
        class="absolute! inset-0 -z-1 pointer-events-none bgx-leaf bgx-size-32 bgx-opacity-5"
      />
      <div data-testid="app-sign-in__brand" class="flex items-center gap-1">
        <ui-icon src="logo" class="size-11" />
        <h1 class="text-7xl font-bold">{{ t('app.title') }}</h1>
      </div>

      <div
        data-testid="app-sign-in__preview"
        class="[@media(orientation:landscape)_and_(max-height:600px)]:hidden"
      >
        <deck-design-preview
          :cover="preview_cover"
          :card_attributes="preview_attributes"
          :side="preview_side"
          @update:side="flipPreviewSide"
        />
      </div>
    </div>

    <div
      data-testid="app-sign-in__actions"
      class="w-full max-w-100 mx-auto flex flex-col items-center gap-5 pt-8 pb-safe-6 px-safe-6 [@media(orientation:landscape)_and_(max-height:600px)]:self-center [@media(orientation:landscape)_and_(max-height:600px)]:pt-safe-6"
    >
      <ui-button
        size="xl"
        full-width
        data-palette="brand"
        icon-left="apple-logo"
        data-testid="app-sign-in__apple"
      >
        {{ t('welcome-view.app-sign-in.apple-button') }}
      </ui-button>

      <ui-divider :label="t('welcome-view.app-sign-in.divider-label')" />

      <div data-testid="app-sign-in__secondary-actions" class="w-full flex gap-3">
        <ui-button
          neutral
          size="lg"
          full-width
          icon-left="google-logo"
          data-testid="app-sign-in__google"
          @press="auth.submitOAuth('google')"
        >
          {{ t('welcome-view.app-sign-in.google-short-button') }}
        </ui-button>

        <ui-button
          neutral
          size="lg"
          full-width
          icon-left="account-circle-add"
          data-testid="app-sign-in__email"
          @press="openSignup()"
        >
          {{ t('welcome-view.app-sign-in.email-short-button') }}
        </ui-button>
      </div>

      <p data-testid="app-sign-in__login" class="flex items-center gap-1 text-base text-ink-muted">
        {{ t('welcome-view.app-sign-in.login-prompt') }}
        <ui-button variant="ghost" size="sm" :fancy-hover="false" @press="openLogin()">
          {{ t('welcome-view.app-sign-in.login-link') }}
        </ui-button>
      </p>
    </div>
  </section>

  <section
    v-else
    data-testid="app-sign-in"
    class="flex flex-col [@media(orientation:landscape)_and_(max-height:600px)]:flex-row [@media(orientation:landscape)_and_(max-height:600px)]:items-center [@media(orientation:landscape)_and_(max-height:600px)]:gap-10 w-full min-h-dvh pt-safe-10 [@media(orientation:landscape)_and_(max-height:600px)]:pt-safe-6 pb-safe-6 px-safe-6 bg-surface relative isolate"
  >
    <div
      data-testid="app-sign-in__pattern"
      aria-hidden="true"
      class="absolute! inset-0 -z-1 pointer-events-none bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern) bg-center"
    />

    <div
      data-testid="app-sign-in__brand"
      class="flex flex-col items-center gap-2 text-ink text-center [@media(orientation:landscape)_and_(max-height:600px)]:flex-1"
    >
      <div data-testid="app-sign-in__logo-lockup" class="flex items-center gap-1">
        <ui-icon src="logo" class="size-11" />
        <h1 class="text-7xl font-bold">{{ t('app.title') }}</h1>
      </div>
      <p class="text-lg max-w-80">{{ t('welcome-view.app-sign-in.subheading') }}</p>
    </div>

    <div
      data-testid="app-sign-in__preview"
      class="grow flex items-center justify-center py-6 [@media(orientation:landscape)_and_(max-height:600px)]:hidden [--card-w-full:var(--card-w-xs)] [@media(min-height:800px)]:[--card-w-full:var(--card-w-md)]"
    >
      <deck-design-preview
        :cover="preview_cover"
        :card_attributes="preview_attributes"
        :side="preview_side"
        @update:side="flipPreviewSide"
      />
    </div>

    <div
      data-testid="app-sign-in__actions"
      class="w-full max-w-100 mx-auto flex flex-col gap-3 [@media(orientation:landscape)_and_(max-height:600px)]:flex-1"
    >
      <ui-button
        neutral
        size="xl"
        full-width
        icon-left="apple-logo"
        data-testid="app-sign-in__apple"
      >
        {{ t('welcome-view.app-sign-in.apple-button') }}
      </ui-button>

      <ui-button
        neutral
        size="xl"
        full-width
        icon-left="google-logo"
        data-testid="app-sign-in__google"
        @press="auth.submitOAuth('google')"
      >
        {{ t('welcome-view.app-sign-in.google-button') }}
      </ui-button>

      <ui-button
        size="xl"
        full-width
        data-palette="brand"
        icon-left="account-circle-add"
        data-testid="app-sign-in__email"
        @press="openSignup()"
      >
        {{ t('welcome-view.app-sign-in.email-button') }}
      </ui-button>

      <ui-button
        variant="ghost"
        size="lg"
        full-width
        :fancy-hover="false"
        data-testid="app-sign-in__login"
        @press="openLogin()"
      >
        {{ t('welcome-view.app-sign-in.login-button') }}
      </ui-button>
    </div>
  </section>
</template>
