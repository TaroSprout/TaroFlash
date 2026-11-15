export const overridable =
  (defaults) =>
  (overrides = {}) => ({ ...defaults, ...overrides })
