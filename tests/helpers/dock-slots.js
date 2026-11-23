export const slotOfKind = (slots, kind) => slots.find((slot) => slot.kind === kind)

export const keySlot = (label, main = false, icon = 'plus') => ({
  kind: 'key',
  key: { icon, label, onPress: () => {} },
  main
})

export const popoverSlot = (name, icon = 'plus') => {
  const { onPress: _onPress, ...key } = keySlot('ignored', false, icon).key

  return { kind: 'key', key: { ...key, popover: name } }
}
