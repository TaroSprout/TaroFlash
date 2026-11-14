export const inlineStyleOf = (wrapper, selector, name) =>
  wrapper.get(selector).element.style.getPropertyValue(name)
