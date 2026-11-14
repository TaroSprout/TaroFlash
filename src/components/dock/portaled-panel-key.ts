import type { InjectionKey } from 'vue'

export type PortaledPanelContext = {
  close: () => void
}

export const portaledPanelKey = Symbol('portaledPanel') as InjectionKey<PortaledPanelContext>
