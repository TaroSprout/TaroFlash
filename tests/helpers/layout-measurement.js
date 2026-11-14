export const measurementOf = (width, insets = {}) => ({
  width,
  insets: { top: 0, right: 0, bottom: 0, left: 0, ...insets }
})
