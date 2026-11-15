export const measurementOf = (width, insets = {}, extra = {}) => ({
  width,
  insets: { top: 0, right: 0, bottom: 0, left: 0, ...insets },
  ...extra
})

export const sideDockMeasurement = (extra = {}) =>
  measurementOf(951, { right: 84, bottom: 21 }, { viewport_height: 669, ...extra })

export const bottomDockMeasurement = (extra = {}) =>
  measurementOf(390, { bottom: 34 }, { viewport_height: 844, ...extra })
