export function mountElement(tag = 'div', dataset = {}) {
  const el = document.createElement(tag)
  Object.assign(el.dataset, dataset)
  return document.body.appendChild(el)
}
