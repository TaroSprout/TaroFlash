import { onScopeDispose, toValue, watchEffect, type MaybeRefOrGetter } from 'vue'
import { setStatusBarText, type StatusBarText } from '@/platform/status-bar'

type Claim = { text: () => StatusBarText }

const claims: Claim[] = []

function apply() {
  const top = claims[claims.length - 1]

  if (!top) return

  const text = top.text()
  setStatusBarText(text)
}

/** Claims the status bar text for the calling screen; the latest claim wins and a released one hands back to the one under it. */
export function useStatusBarText(text: MaybeRefOrGetter<StatusBarText>) {
  const claim: Claim = { text: () => toValue(text) }
  claims.push(claim)

  const stop = watchEffect(() => {
    const current = claim.text()
    if (claims[claims.length - 1] === claim) setStatusBarText(current)
  })

  onScopeDispose(() => {
    stop()
    const index = claims.indexOf(claim)
    if (index !== -1) claims.splice(index, 1)
    apply()
  })
}
