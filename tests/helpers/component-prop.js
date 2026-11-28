export function componentProp(wrapper, name, prop, index = 0) {
  return wrapper.findAllComponents({ name }).at(index).props(prop)
}
