export function focusedOpener(): () => HTMLElement | undefined {
  const focused = document.activeElement
  const opener = focused instanceof HTMLElement && focused !== document.body ? focused : undefined

  return () => opener
}
