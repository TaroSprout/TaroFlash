import { h } from 'vue'

export function slotStub(testid, children, tag = 'div', attrs = {}) {
  return (props) =>
    h(
      tag,
      { ...attrs, 'data-testid': testid },
      typeof children === 'function' ? children(props) : children
    )
}
