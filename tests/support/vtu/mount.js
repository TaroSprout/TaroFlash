import { mount, shallowMount } from '@vue/test-utils'

export function mountComponent(
  Component,
  { props = {}, stubs = {}, shallow = false, global = {}, ...rest } = {}
) {
  const mountFn = shallow ? shallowMount : mount

  return mountFn(Component, {
    ...rest,
    props,
    global: { ...global, stubs: { ...global.stubs, ...stubs } }
  })
}
