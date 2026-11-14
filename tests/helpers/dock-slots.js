export const moreOf = (slots) => slots.find((slot) => slot.kind === 'more')

export const moreItemFor = (slots, label) =>
  moreOf(slots).items.find((item) => item.label === label)
