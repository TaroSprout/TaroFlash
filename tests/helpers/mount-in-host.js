import { mount, shallowMount } from '@vue/test-utils'

export function mountInHost(Component, { host_style = '', shallow = false, global = {} } = {}) {
  const host = document.createElement('div')
  host.style.cssText = host_style
  document.body.appendChild(host)

  const mountFn = shallow ? shallowMount : mount
  const wrapper = mountFn(Component, { attachTo: host, global })

  return { wrapper, host }
}
