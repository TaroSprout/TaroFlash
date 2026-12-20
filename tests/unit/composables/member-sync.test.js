import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { withSetup } from '@tests/helpers/mount-composable'

const { noticeErrorMock, memberState } = vi.hoisted(() => ({
  noticeErrorMock: vi.fn(),
  memberState: {}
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
import { memberSync } from '@/composables/member-sync'

function spec() {
  return withSetup(memberSync).result
}

function wakeOn() {
  const handler = vi.fn()
  const offs = spec().wake.map((wake) => wake(handler))

  return { handler, off: () => offs.forEach((off) => off()) }
}

beforeEach(() => {
  noticeErrorMock.mockReset()
  memberState.member.id = undefined
  memberState.member.plan = undefined
})

describe('memberSync', () => {
  test('talks to the server through the change api', () => {
    expect(spec().remote).toEqual({ send: sendChanges, pull: pullChanges })
  })

  test('a paid member is the current member', () => {
    memberState.member.id = 'member-a'
    memberState.member.plan = 'paid'

    expect(spec().current_member()).toBe('member-a')
  })

  test('a free member or an unloaded plan is no member', () => {
    memberState.member.id = 'member-a'
    const { current_member } = spec()

    expect(current_member()).toBeNull()

    memberState.member.plan = 'free'
    expect(current_member()).toBeNull()
  })

  test('a plan flip from free to paid is read on the next call', () => {
    memberState.member.id = 'member-a'
    memberState.member.plan = 'free'
    const { current_member } = spec()

    memberState.member.plan = 'paid'

    expect(current_member()).toBe('member-a')
  })

  test('signing in wakes sync', async () => {
    const { handler, off } = wakeOn()

    await sessionEvents.signedIn.emit()
    off()

    expect(handler).toHaveBeenCalledOnce()
  })

  test('a member profile loading wakes sync', async () => {
    const { handler, off } = wakeOn()

    await memberLoaded.emit()
    off()

    expect(handler).toHaveBeenCalledOnce()
  })

  test('a halt raises a blocking error panel that refreshes the page', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })

    spec().onHalt('member-a')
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
