import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const { createPullerMock, pullMemberMock, memberState } = vi.hoisted(() => ({
  createPullerMock: vi.fn(),
  pullMemberMock: vi.fn(),
  memberState: {}
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@/sync', async (importOriginal) => ({
  ...(await importOriginal()),
  createPuller: createPullerMock,
  pullMember: pullMemberMock
}))

vi.mock('@/api/changes', () => ({ pullChanges: vi.fn() }))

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

import { pullChanges } from '@/api/changes'
import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { deviceDatabasePlugin } from '@/composables/device-database'
import { changePullerPlugin } from '@/composables/change-puller'

let puller
let sync
const step = vi.fn()
let sent_listener
let sent_off

function install(outcome) {
  const boot = () => Promise.resolve(outcome)
  const plugins = [deviceDatabasePlugin({ writes: {}, boot }), changePullerPlugin()]

  return withSetup(() => {}, { plugins })
}

function ready() {
  return { status: 'ready', engine: { writes: {}, reads: {}, sync } }
}

function currentMember() {
  return createPullerMock.mock.calls[0][1]()
}

async function installReady() {
  install(ready())
  await flushPromises()
  puller.kick.mockClear()
}

beforeEach(() => {
  puller = { kick: vi.fn(() => Promise.resolve()), stop: vi.fn() }
  sent_off = vi.fn()
  sync = {
    onSent: vi.fn((listener) => {
      sent_listener = listener
      return sent_off
    })
  }
  sent_listener = undefined
  createPullerMock.mockReset()
  pullMemberMock.mockReset()
  pullMemberMock.mockReturnValue(step)
  createPullerMock.mockReturnValue(puller)
  memberState.member.id = undefined
  memberState.member.plan = undefined
})

describe('changePullerPlugin', () => {
  test('a ready database creates a puller and kicks it once', async () => {
    install(ready())
    await flushPromises()

    expect(pullMemberMock).toHaveBeenCalledWith(sync, pullChanges)
    expect(createPullerMock).toHaveBeenCalledWith(step, expect.any(Function))
    expect(puller.kick).toHaveBeenCalledOnce()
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

    expect(puller.kick).toHaveBeenCalledOnce()
    expect(currentMember()).toBe('member-a')
  })

  test('a cleared send kicks the puller', async () => {
    await installReady()

    sent_listener()

    expect(puller.kick).toHaveBeenCalledOnce()
  })

  test('signing in kicks the puller', async () => {
    await installReady()

    await sessionEvents.signedIn.emit()

    expect(puller.kick).toHaveBeenCalledOnce()
  })

  test('a member profile loading kicks the puller', async () => {
    await installReady()

    await memberLoaded.emit()

    expect(puller.kick).toHaveBeenCalledOnce()
  })

  test('unmounting the app stops the puller and drops its listeners', async () => {
    const { unmount } = install(ready())
    await flushPromises()
    puller.kick.mockClear()

    unmount()
    await sessionEvents.signedIn.emit()
    await memberLoaded.emit()

    expect(puller.stop).toHaveBeenCalledOnce()
    expect(sent_off).toHaveBeenCalledOnce()
    expect(puller.kick).not.toHaveBeenCalled()
  })
})
