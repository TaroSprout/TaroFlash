export function isRendered(el: HTMLElement | undefined): el is HTMLElement {
  return !!el && el.isConnected && el.getClientRects().length > 0
}
