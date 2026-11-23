export function testidEl(wrapper, id) {
  return wrapper.find(`[data-testid="${id}"]`)
}

export function testidAll(wrapper, id) {
  return wrapper.findAll(`[data-testid="${id}"]`)
}

export function testidNodes(wrapper, id) {
  return testidAll(wrapper, id).map((match) => match.element)
}

export function findByTestid(wrapper, id, predicate) {
  return testidAll(wrapper, id).find(predicate)
}
