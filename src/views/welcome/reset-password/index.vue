<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import DialogCardPager from '@/components/layout-kit/dialog-card/dialog-card-pager.vue'
import ResetPasswordForm from './form.vue'
import ResetPasswordSuccess from './success.vue'
import { useResetPasswordActions } from '@/composables/auth/use-reset-password-actions'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { emitSfx } from '@/sfx/bus'
import { useOverlayContext } from '@/composables/overlay/overlay-context'

const SUCCESS_DISPLAY_MS = 1400

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const { t } = useI18n()
const router = useRouter()
const { close } = useOverlayContext()

const { password, confirm_password, loading, errors, success, submit } = useResetPasswordActions()

onMounted(() => emitSfx('dialog.open-chime'))
onBeforeUnmount(() => emitSfx('dialog.close'))

async function onSubmit() {
  const result = await submit()

  if (result !== 'success') return

  emitSfx('notice.success')
  await wait(SUCCESS_DISPLAY_MS)
  close()
  router.push({ name: 'authenticated' })
}
</script>

<template>
  <dialog-card
    data-testid="reset-password-modal-card"
    class="gap-0!"
    size="sm"
    float_header
    :title="t('reset-password-modal.heading')"
    :show_header="!success"
  >
    <dialog-card-pager mode="out-in">
      <reset-password-form
        v-if="!success"
        key="form"
        v-model:password="password"
        v-model:confirm-password="confirm_password"
        :errors="errors"
        :loading="loading"
        @submit="onSubmit"
      />
      <reset-password-success v-else key="success" />
    </dialog-card-pager>
  </dialog-card>
</template>
