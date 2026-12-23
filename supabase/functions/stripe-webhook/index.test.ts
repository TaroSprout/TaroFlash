import { assertEquals, assertStringIncludes } from '@std/assert'
import { postRequest } from '../_shared/test-utils.ts'
import { handler, type Deps } from './index.ts'
import { STRIPE_API_VERSION } from '../_shared/stripe.ts'

type FakeOpts = {
  // members.select(...).eq(...).maybeSingle() result (refundIfPendingDeletion)
  deleteState?: {
    id: string
    delete_at: string | null
    stripe_subscription_id: string | null
  } | null
  // plans.select('id').eq(...).single() result
  planRow?: { id: string } | null
  invoice?: any
  updateError?: { message: string } | null
}

const DEFAULT_PLAN = { id: 'paid' }
const DEFAULT_INVOICE = {
  id: 'in_1',
  amount_paid: 1000,
  currency: 'usd',
  post_payment_credit_notes_amount: 0
}

function makeDeps(opts: FakeOpts = {}) {
  const calls = {
    membersUpdate: [] as any[],
    subscriptionsCancel: [] as string[],
    invoicesRetrieve: [] as string[],
    creditNotesCreate: [] as any[]
  }

  const planRow = opts.planRow === undefined ? DEFAULT_PLAN : opts.planRow

  const supabase = {
    from: (table: string) => {
      if (table === 'plans') {
        return {
          select: () => ({
            eq: () => ({
              single: () =>
                Promise.resolve({
                  data: planRow,
                  error: planRow ? null : { message: 'no matching plan' }
                })
            })
          })
        }
      }
      // members
      return {
        update: (vals: any) => {
          calls.membersUpdate.push(vals)
          return {
            eq: () => Promise.resolve({ error: opts.updateError ?? null })
          }
        },
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: opts.deleteState === undefined ? null : opts.deleteState,
                error: null
              })
          })
        })
      }
    }
  } as any

  const stripe = {
    webhooks: {
      constructEventAsync: (body: string) => Promise.resolve(JSON.parse(body))
    },
    subscriptions: {
      cancel: (id: string) => {
        calls.subscriptionsCancel.push(id)
        return Promise.resolve({ id, status: 'canceled' })
      }
    },
    invoices: {
      retrieve: (id: string) => {
        calls.invoicesRetrieve.push(id)
        return Promise.resolve(
          opts.invoice === undefined ? { ...DEFAULT_INVOICE, id } : opts.invoice
        )
      }
    },
    creditNotes: {
      create: (args: any) => {
        calls.creditNotesCreate.push(args)
        return Promise.resolve({ id: 'cn_1' })
      }
    }
  } as any

  const deps: Deps = {
    stripe,
    supabase,
    cryptoProvider: {} as any,
    webhookSecret: 'whsec_test'
  }

  return { deps, calls }
}

function subscriptionEvent(type: string, overrides: Record<string, unknown> = {}) {
  return {
    type,
    api_version: STRIPE_API_VERSION,
    data: {
      object: {
        customer: 'cus_1',
        status: 'active',
        id: 'sub_1',
        items: { data: [{ price: { id: 'price_1' } }] },
        ...overrides
      }
    }
  }
}

function req(event: unknown, headers: Record<string, string> = { 'stripe-signature': 'sig_test' }) {
  return postRequest(event, headers)
}

Deno.test('returns 405 for a non-POST request', async () => {
  const { deps } = makeDeps()
  const res = await handler(new Request('http://localhost/stripe-webhook', { method: 'GET' }), deps)
  assertEquals(res.status, 405)
})

Deno.test('returns 400 when the stripe-signature header is missing', async () => {
  const { deps } = makeDeps()
  const res = await handler(req(subscriptionEvent('customer.subscription.updated'), {}), deps)
  assertEquals(res.status, 400)
  assertEquals(await res.text(), 'Missing stripe-signature header')
})

Deno.test('returns 400 Invalid signature when constructEventAsync rejects', async () => {
  const { deps } = makeDeps()
  deps.stripe.webhooks.constructEventAsync = () => Promise.reject(new Error('bad signature'))
  const res = await handler(req(subscriptionEvent('customer.subscription.updated')), deps)
  assertEquals(res.status, 400)
  assertStringIncludes(await res.text(), 'Invalid signature:')
})

Deno.test('customer.subscription.deleted moves the member to free [obligation]', async () => {
  const { deps, calls } = makeDeps()
  const res = await handler(req(subscriptionEvent('customer.subscription.deleted')), deps)

  assertEquals(res.status, 200)
  assertEquals(calls.membersUpdate, [{ plan: 'free', stripe_subscription_id: null }])
})

Deno.test('an active subscription moves the member to its plan [obligation]', async () => {
  const { deps, calls } = makeDeps()
  const res = await handler(
    req(subscriptionEvent('customer.subscription.updated', { status: 'active' })),
    deps
  )

  assertEquals(res.status, 200)
  assertEquals(calls.membersUpdate, [{ plan: 'paid', stripe_subscription_id: 'sub_1' }])
})

Deno.test('a subscription that is neither active nor trialing moves the member to free', async () => {
  const { deps, calls } = makeDeps()
  const res = await handler(
    req(subscriptionEvent('customer.subscription.updated', { status: 'canceled' })),
    deps
  )

  assertEquals(res.status, 200)
  assertEquals(calls.membersUpdate, [{ plan: 'free', stripe_subscription_id: null }])
})

Deno.test('no plan matching the price_id skips the members update', async () => {
  const { deps, calls } = makeDeps({ planRow: null })
  const res = await handler(req(subscriptionEvent('customer.subscription.updated')), deps)

  assertEquals(res.status, 200)
  assertEquals(calls.membersUpdate.length, 0)
})

Deno.test('invoice.payment_succeeded refunds and re-cancels when the member is pending deletion', async () => {
  const { deps, calls } = makeDeps({
    deleteState: {
      id: 'member_1',
      delete_at: '2026-01-01T00:00:00Z',
      stripe_subscription_id: 'sub_1'
    }
  })
  const res = await handler(
    req({
      type: 'invoice.payment_succeeded',
      api_version: STRIPE_API_VERSION,
      data: { object: { customer: 'cus_1', id: 'in_1' } }
    }),
    deps
  )

  assertEquals(res.status, 200)
  assertEquals(calls.invoicesRetrieve, ['in_1'])
  assertEquals(calls.creditNotesCreate.length, 1)
  assertEquals(calls.subscriptionsCancel, ['sub_1'])
})

Deno.test('invoice.payment_succeeded is a no-op for a live (non-pending-deletion) account', async () => {
  const { deps, calls } = makeDeps({ deleteState: null })
  const res = await handler(
    req({
      type: 'invoice.payment_succeeded',
      api_version: STRIPE_API_VERSION,
      data: { object: { customer: 'cus_1', id: 'in_1' } }
    }),
    deps
  )

  assertEquals(res.status, 200)
  assertEquals(calls.invoicesRetrieve.length, 0)
  assertEquals(calls.subscriptionsCancel.length, 0)
})

Deno.test('an unhandled event type acks 200 with no side effects', async () => {
  const { deps, calls } = makeDeps()
  const res = await handler(
    req({
      type: 'checkout.session.completed',
      api_version: STRIPE_API_VERSION,
      data: { object: {} }
    }),
    deps
  )

  assertEquals(res.status, 200)
  assertEquals(await res.json(), { received: true })
  assertEquals(calls.membersUpdate.length, 0)
})

Deno.test('returns 500 Handler error when the members update fails', async () => {
  const { deps } = makeDeps({ updateError: { message: 'update boom' } })
  const res = await handler(req(subscriptionEvent('customer.subscription.deleted')), deps)

  assertEquals(res.status, 500)
  assertEquals(await res.text(), 'Handler error')
})
