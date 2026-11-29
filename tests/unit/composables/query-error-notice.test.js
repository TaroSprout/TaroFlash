import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { effectScope, nextTick, ref } from 'vue'

const { noticeErrorMock } = vi.hoisted(() => ({ noticeErrorMock: vi.fn() }))

vi.mock('@/stores/notice-store', () => ({ useNoticeStore: () => ({ error: noticeErrorMock }) }))

import { useQueryErrorNotice } from '@/composables/query-error-notice'

function setup(error, ...args) {
  effectScope().run(() => useQueryErrorNotice(error, ...args))
}

describe('useQueryErrorNotice', () => {
  beforeEach(() => noticeErrorMock.mockReset())

  test('raises the notice when the error turns truthy', async () => {
    const error = ref(null)

    setup(error, 'deck-view.load-error')
    error.value = new Error('boom')
    await nextTick()

    expect(noticeErrorMock).toHaveBeenCalledWith('deck-view.load-error')
  })

  test('passes notice options through', async () => {
    const error = ref(null)
    const options = { variant: 'panel' }

    setup(() => error.value, 'member.load-error', options)
    error.value = new Error('boom')
    await nextTick()

    expect(noticeErrorMock).toHaveBeenCalledWith('member.load-error', options)
  })

  test('stays quiet when the error clears', async () => {
    const error = ref(new Error('boom'))

    setup(error, 'deck-view.load-error')
    error.value = null
    await nextTick()

    expect(noticeErrorMock).not.toHaveBeenCalled()
  })
})
