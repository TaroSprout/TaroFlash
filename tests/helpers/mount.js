import { mount, shallowMount } from '@vue/test-utils'

export function mountWith(Component, { props = {}, stubs = {}, shallow = false, ...rest } = {}) {
  const mountFn = shallow ? shallowMount : mount
  return mountFn(Component, { props, global: { stubs }, ...rest })
}
