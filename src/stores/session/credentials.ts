import {
  updatePassword as supaUpdatePassword,
  verifyPassword as supaVerifyPassword,
  requestReauthCode as supaRequestReauthCode,
  verifyReauthCode as supaVerifyReauthCode,
  requestPasswordReset as supaRequestPasswordReset,
  type UpdatePasswordOutcome,
  type VerifyPasswordOutcome,
  type RequestReauthCodeOutcome,
  type VerifyReauthCodeOutcome,
  type RequestPasswordResetOutcome
} from '@/api/session'

export function useCredentialActions(refreshHasPassword: () => Promise<void>) {
  async function updatePassword(password: string): Promise<UpdatePasswordOutcome> {
    const outcome = await supaUpdatePassword(password)

    if (outcome === 'success') await refreshHasPassword()

    return outcome
  }

  function verifyPassword(password: string): Promise<VerifyPasswordOutcome> {
    return supaVerifyPassword(password)
  }

  function requestReauthCode(): Promise<RequestReauthCodeOutcome> {
    return supaRequestReauthCode()
  }

  function verifyReauthCode(code: string): Promise<VerifyReauthCodeOutcome> {
    return supaVerifyReauthCode(code)
  }

  function requestPasswordReset(email: string): Promise<RequestPasswordResetOutcome> {
    return supaRequestPasswordReset(email)
  }

  return {
    updatePassword,
    verifyPassword,
    requestReauthCode,
    verifyReauthCode,
    requestPasswordReset
  }
}
