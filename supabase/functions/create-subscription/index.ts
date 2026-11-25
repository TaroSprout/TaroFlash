// Creates a Checkout Session (subscription mode, embedded UI) for the
// caller's plan.
//
// The client mounts our own Payment Element against the Session's
// client_secret and calls `checkout.confirm()` — appearance stays ours,
// Stripe owns creating the underlying Subscription + PaymentIntent.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { makeStripe, type Stripe } from '../_shared/stripe.ts'
import { err, json, readBody } from '../_shared/http.ts'
import { authenticate, getUserFromHeader, type AuthDeps } from '../_shared/auth.ts'

export type StripeLike = Pick<Stripe, 'checkout' | 'customers'>

type CheckoutRequest = { planId?: string; returnUrl?: string }

export type Deps = AuthDeps & {
  admin: SupabaseClient
  stripe: StripeLike
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  const auth = await authenticate(req, deps)

  if (auth instanceof Response) return auth

  const { user } = auth

  const { admin, stripe } = deps

  try {
    const { planId, returnUrl } = (await readBody<CheckoutRequest>(req)) ?? {}

    if (!planId) {
      return err('Missing planId')
    }
    if (!returnUrl) {
      return err('Missing returnUrl')
    }

    // Client sends plan id, server resolves to Stripe price id via plans.
    const { data: plan } = await admin
      .from('plans')
      .select('stripe_price_id')
      .eq('id', planId)
      .eq('is_active', true)
      .maybeSingle()

    if (!plan?.stripe_price_id) {
      return err(`Plan not purchasable: ${planId}`)
    }

    // Get — or create — the Stripe customer for this member.
    const { data: member } = await admin
      .from('members')
      .select('stripe_customer_id')
      .eq('id', user.id)
      .single()

    let customerId = member?.stripe_customer_id ?? null

    if (!customerId) {
      const existing = await stripe.customers.list({ email: user.email ?? undefined, limit: 1 })
      const customer =
        existing.data[0] ??
        (await stripe.customers.create({
          email: user.email ?? undefined,
          metadata: { member_id: user.id }
        }))
      customerId = customer.id

      await admin.from('members').update({ stripe_customer_id: customerId }).eq('id', user.id)
    }

    // Checkout Session in subscription mode still creates a real Subscription
    // object underneath — completing the embedded Payment Element activates
    // it, at which point the webhook fires `customer.subscription.updated`,
    // same as before.
    //
    // ui_mode: 'elements' is a preview feature (Stripe-Version 2026-03-25.dahlia)
    // not yet reflected in this SDK version's published types — cast past the
    // stable-only UiMode union until stripe-node catches up.
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      ui_mode: 'elements',
      customer: customerId,
      line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
      subscription_data: { metadata: { member_id: user.id } },
      return_url: returnUrl
    } as unknown as Stripe.Checkout.SessionCreateParams)

    if (!session.client_secret) {
      return err('No client_secret on Checkout Session', 500)
    }

    return json({ clientSecret: session.client_secret })
  } catch (e) {
    console.error(e)
    return err('Error creating subscription', 500)
  }
}

if (import.meta.main) {
  const stripe = makeStripe()

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  Deno.serve((req) =>
    handler(req, {
      admin,
      stripe,
      getUser: getUserFromHeader
    })
  )
}
