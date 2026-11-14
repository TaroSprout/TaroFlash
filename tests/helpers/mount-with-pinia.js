import { mount, shallowMount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { vi } from 'vite-plus/test'

export function mountWithPinia(
  component,
  { full = false, props, provide, stubs, initialState } = {}
) {
  const mountFn = full ? mount : shallowMount

  return mountFn(component, {
    props,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false, initialState })],
      provide,
      stubs
    }
  })
}
