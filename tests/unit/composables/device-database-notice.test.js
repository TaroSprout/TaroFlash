import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { effectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'

const { noticeErrorMock, noticeWarnMock, deviceDatabase } = vi.hoisted(() => ({
  noticeErrorMock: vi.fn(),
  noticeWarnMock: vi.fn(),
  deviceDatabase: { settled: null }
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: noticeErrorMock, warn: noticeWarnMock })
}))

vi.mock('@/composables/device-database', () => ({
  useDeviceDatabase: () => deviceDatabase
}))

import { useDeviceDatabaseNotice } from '@/composables/device-database-notice'

async function settleAs(status) {
  deviceDatabase.settled = Promise.resolve(status)
  effectScope().run(() => useDeviceDatabaseNotice())
  await flushPromises()
}

const blocking_panel = expect.objectContaining({
  variant: 'panel',
  closable: false,
  actions: [expect.objectContaining({ label: 'notice.refresh-label' })]
})

describe('useDeviceDatabaseNotice', () => {
  beforeEach(() => {
    noticeErrorMock.mockReset()
    noticeWarnMock.mockReset()
  })

  test('a busy database raises a blocking warning panel', async () => {
    await settleAs('busy')

    expect(noticeWarnMock).toHaveBeenCalledWith('device-database.busy.heading', blocking_panel)
    expect(noticeWarnMock.mock.calls[0][1].subMessage).toBe('device-database.busy.message')
    expect(noticeErrorMock).not.toHaveBeenCalled()
  })

  test.each(['newer', 'failed'])('a %s database raises a blocking error panel', async (status) => {
    await settleAs(status)

    expect(noticeErrorMock).toHaveBeenCalledWith('device-database.newer.heading', blocking_panel)
    expect(noticeErrorMock.mock.calls[0][1].subMessage).toBe('device-database.newer.message')
    expect(noticeWarnMock).not.toHaveBeenCalled()
  })

  test('nothing is raised before the database settles', () => {
    deviceDatabase.settled = new Promise(() => {})
    effectScope().run(() => useDeviceDatabaseNotice())

    expect(noticeWarnMock).not.toHaveBeenCalled()
    expect(noticeErrorMock).not.toHaveBeenCalled()
  })

  test('the refresh action reloads the page', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })

    await settleAs('newer')
    noticeErrorMock.mock.calls[0][1].actions[0].onClick()

    expect(reload).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  test('ready raises no notice', async () => {
    await settleAs('ready')

    expect(noticeWarnMock).not.toHaveBeenCalled()
    expect(noticeErrorMock).not.toHaveBeenCalled()
  })
})
