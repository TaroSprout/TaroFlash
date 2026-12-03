import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Icon } from '@tests/support/components/ui-kit/icon/icon'
import logger from '@/utils/logger'

vi.spyOn(logger, 'warn')

function mountIcon(src) {
  return Icon.mount({ shallow: true, props: { src } })
}

describe('UiIcon', () => {
  beforeEach(() => {
    vi.mocked(logger.warn).mockReset()
  })

  test('renders a component for a known eager icon', async () => {
    const wrapper = mountIcon('add')
    await flushPromises()
    expect(wrapper.exists).toBe(true)
  })

  test('logs a warning for a missing icon name', async () => {
    mountIcon('nonexistent-icon-xyz')
    await flushPromises()
    expect(logger.warn).toHaveBeenCalledWith('Missing icon: nonexistent-icon-xyz')
  })

  test('sets alt attribute to the src prop value', async () => {
    const wrapper = mountIcon('add')
    await flushPromises()
    expect(wrapper.attr('alt')).toBe('add')
  })
})
