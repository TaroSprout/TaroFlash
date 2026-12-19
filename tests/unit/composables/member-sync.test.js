import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const {
  createSyncLoopMock,
  syncPassMock,
  sendBatchMock,
  pullMemberMock,
  noticeErrorMock,
  memberState
} = vi.hoisted(() => ({
  createSyncLoopMock: vi.fn(),
  syncPassMock: vi.fn(),
  sendBatchMock: vi.fn(),
  pullMemberMock: vi.fn(),
  noticeErrorMock: vi.fn(),
  memberState: {}
}))

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

vi.mock('@/sync', async (importOriginal) => ({
  ...(await importOriginal()),
  createSyncLoop: createSyncLoopMock,
  syncPass: syncPassMock,
  sendBatch: sendBatchMock,
  pullMember: pullMemberMock
}))

vi.mock('@/api/changes', () => ({ sendChanges: vi.fn(), pullChanges: vi.fn() }))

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

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: noticeErrorMock })
}))

import { pullChanges, sendChanges } from '@/api/changes'
import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { deviceDatabasePlugin } from '@/composables/device-database'
import { memberSyncPlugin } from '@/composables/member-sync'

let loop
let sync
const send_step = vi.fn()
const pull_step = vi.fn()
const pass_step = vi.fn()
let logged_listener
let logged_off

function install(outcome) {
  const boot = () => Promise.resolve(outcome)
  const plugins = [deviceDatabasePlugin({ writes: {}, boot }), memberSyncPlugin()]

  return withSetup(() => {}, { plugins })
}

function ready() {
  return { status: 'ready', engine: { writes: {}, reads: {}, sync } }
}

function currentMember() {
  return createSyncLoopMock.mock.calls[0][1]()
}

function halt() {
  createSyncLoopMock.mock.calls[0][2].onHalt('member-a')
}

async function installReady() {
  install(ready())
  await flushPromises()
  loop.kick.mockClear()
}

beforeEach(() => {
  loop = { kick: vi.fn(() => Promise.resolve()), stop: vi.fn() }
  logged_off = vi.fn()
  sync = {
    onLogged: vi.fn((listener) => {
      logged_listener = listener
      return logged_off
    })
  }
  logged_listener = undefined
  createSyncLoopMock.mockReset()
  createSyncLoopMock.mockReturnValue(loop)
  sendBatchMock.mockReset()
  sendBatchMock.mockReturnValue(send_step)
  pullMemberMock.mockReset()
  pullMemberMock.mockReturnValue(pull_step)
  syncPassMock.mockReset()
  syncPassMock.mockReturnValue(pass_step)
  noticeErrorMock.mockReset()
  memberState.member.id = undefined
  memberState.member.plan = undefined
})

describe('memberSyncPlugin', () => {
  test('a ready database creates one sync loop over send then pull and kicks it once', async () => {
    install(ready())
    await flushPromises()

    expect(sendBatchMock).toHaveBeenCalledWith(sync, sendChanges)
    expect(pullMemberMock).toHaveBeenCalledWith(sync, pullChanges)
    expect(syncPassMock).toHaveBeenCalledWith(send_step, pull_step)
    expect(createSyncLoopMock).toHaveBeenCalledOnce()
    expect(createSyncLoopMock).toHaveBeenCalledWith(pass_step, expect.any(Function), {
      onHalt: expect.any(Function)
    })
    expect(loop.kick).toHaveBeenCalledOnce()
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

    expect(loop.kick).toHaveBeenCalledOnce()
    expect(currentMember()).toBe('member-a')
  })

  test('a logged change kicks the loop', async () => {
    await installReady()

    logged_listener('member-a')

    expect(loop.kick).toHaveBeenCalledOnce()
  })

  test('signing in kicks the loop', async () => {
    await installReady()

    await sessionEvents.signedIn.emit()

    expect(loop.kick).toHaveBeenCalledOnce()
  })

  test('a member profile loading kicks the loop', async () => {
    await installReady()

    await memberLoaded.emit()

    expect(loop.kick).toHaveBeenCalledOnce()
  })

  test('unmounting the app stops the loop and drops its listeners', async () => {
    const { unmount } = install(ready())
    await flushPromises()
    loop.kick.mockClear()

    unmount()
    await sessionEvents.signedIn.emit()
    await memberLoaded.emit()

    expect(loop.stop).toHaveBeenCalledOnce()
    expect(logged_off).toHaveBeenCalledOnce()
    expect(loop.kick).not.toHaveBeenCalled()
  })

  test('a halt raises a blocking error panel that refreshes the page', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    await installReady()

    halt()
    const [heading, options] = noticeErrorMock.mock.calls[0]
    options.actions[0].onClick()

    expect(noticeErrorMock).toHaveBeenCalledOnce()
    expect(heading).toBe('change-sync.newer.heading')
    expect(options).toEqual(
      expect.objectContaining({
        subMessage: 'change-sync.newer.message',
        variant: 'panel',
        closable: false
      })
    )
    expect(options.actions).toEqual([expect.objectContaining({ label: 'notice.refresh-label' })])
    expect(reload).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })
})
