import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const { createSenderMock, memberState } = vi.hoisted(() => ({
  createSenderMock: vi.fn(),
  memberState: {}
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@/sync', async (importOriginal) => ({
  ...(await importOriginal()),
  createSender: createSenderMock
}))

vi.mock('@/api/members', async () => {
  const { createEventHook } = await vi.importActual('@/utils/event-hook')
  return { memberLoaded: createEventHook() }
})

vi.mock('@/stores/session', async () => {
  const { createEventHook } = await vi.importActual('@/utils/event-hook')
  return { sessionEvents: { signedIn: createEventHook() } }
})

vi.mock('@/stores/member', () => {
  const member = { id: undefined, plan: undefined }
  memberState.member = member
  return { useMemberStore: () => member }
})

import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { deviceDatabasePlugin } from '@/composables/device-database'
import { changeSenderPlugin } from '@/composables/change-sender'

let sender
let changes
let logged_listener
let logged_off

function install(outcome) {
  const boot = () => Promise.resolve(outcome)
  const plugins = [deviceDatabasePlugin({ boot }), changeSenderPlugin()]

  return withSetup(() => {}, { plugins })
}

function ready() {
  return { status: 'ready', db: {}, changes }
}

function currentMember() {
  return createSenderMock.mock.calls[0][1]()
}

async function installReady() {
  install(ready())
  await flushPromises()
  sender.kick.mockClear()
}

beforeEach(() => {
  sender = { kick: vi.fn(() => Promise.resolve()), stop: vi.fn() }
  logged_off = vi.fn()
  changes = {
    onLogged: vi.fn((listener) => {
      logged_listener = listener
      return logged_off
    })
  }
  logged_listener = undefined
  createSenderMock.mockReset()
  createSenderMock.mockReturnValue(sender)
  memberState.member.id = undefined
  memberState.member.plan = undefined
})

describe('changeSenderPlugin', () => {
  test('a ready database creates a sender and kicks it once', async () => {
    install(ready())
    await flushPromises()

    expect(createSenderMock).toHaveBeenCalledWith(changes, expect.any(Function))
    expect(sender.kick).toHaveBeenCalledOnce()
  })

  test('a paid member is the current member', async () => {
    memberState.member.id = 'member-a'
    memberState.member.plan = 'paid'

    await installReady()

    expect(currentMember()).toBe('member-a')
  })

  test('a free member or an unloaded plan is no member', async () => {
    memberState.member.id = 'member-a'
    await installReady()

    expect(currentMember()).toBeNull()

    memberState.member.plan = 'free'
    expect(currentMember()).toBeNull()
  })

  test('a plan flip from free to paid is read on the next kick', async () => {
    memberState.member.id = 'member-a'
    memberState.member.plan = 'free'
    await installReady()

    memberState.member.plan = 'paid'
    await memberLoaded.emit()

    expect(sender.kick).toHaveBeenCalledOnce()
    expect(currentMember()).toBe('member-a')
  })

  test('a logged change kicks the sender', async () => {
    await installReady()

    logged_listener('member-a')

    expect(sender.kick).toHaveBeenCalledOnce()
  })

  test('signing in kicks the sender', async () => {
    await installReady()

    await sessionEvents.signedIn.emit()

    expect(sender.kick).toHaveBeenCalledOnce()
  })

  test('a member profile loading kicks the sender', async () => {
    await installReady()

    await memberLoaded.emit()

    expect(sender.kick).toHaveBeenCalledOnce()
  })

  test('unmounting the app stops the sender and drops its listeners', async () => {
    const { unmount } = install(ready())
    await flushPromises()
    sender.kick.mockClear()

    unmount()
    await sessionEvents.signedIn.emit()
    await memberLoaded.emit()

    expect(sender.stop).toHaveBeenCalledOnce()
    expect(logged_off).toHaveBeenCalledOnce()
    expect(sender.kick).not.toHaveBeenCalled()
  })

  test('unmounting before the database is ready creates no sender', async () => {
    const { unmount } = install(ready())

    unmount()
    await flushPromises()

    expect(createSenderMock).not.toHaveBeenCalled()
  })

  test.each(['busy', 'newer', 'failed'])('a %s boot creates no sender', async (status) => {
    install({ status, error: new Error(status) })
    await flushPromises()

    expect(createSenderMock).not.toHaveBeenCalled()
  })
})
