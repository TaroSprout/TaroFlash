let focus_target: (() => void) | null = null

export function setContentFocusTarget(focus: (() => void) | null) {
  focus_target = focus
}

export function focusContentArea() {
  focus_target?.()
}
