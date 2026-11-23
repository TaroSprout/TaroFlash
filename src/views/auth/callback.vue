<script setup lang="ts">
import { onMounted } from 'vue'
import { supabase } from '@/supabase-client'
import { isNewAccountSession } from '@/api/session'
import { consumeOAuthPopupFlag } from '@/platform/auth'
import { useSessionStore } from '@/stores/session'
import { useTracking } from '@/composables/tracking'

const session = useSessionStore()
const tracking = useTracking()

onMounted(async () => {
  await supabase.auth.getSession()

  // Popup flow: the opener owns the navigation and tracks completion, so this tab just closes.
  if (consumeOAuthPopupFlag()) {
    window.close()
    return
  }

  // Redirect flow: this tab resolves, so it tracks a new account.
  if (await isNewAccountSession()) tracking.trackSignupCompleted()

  session.onAuthenticated()
})
</script>
