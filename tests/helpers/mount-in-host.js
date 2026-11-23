import { mount, shallowMount } from '@vue/test-utils'

export function attachHost({ host_style = '', host_data = {} } = {}) {
  const host = document.body.appendChild(document.createElement('div'))
  Object.assign(host.dataset, host_data)
  host.setAttribute('style', host_style)

  return host
}

export function mountInHost(
  Component,
  { shallow = false, global = {}, slots = {}, ...host_options } = {}
) {
  const host = attachHost(host_options)

  const mountFn = shallow ? shallowMount : mount
  const wrapper = mountFn(Component, { attachTo: host, global, slots })

  return { wrapper, host }
}
