export type { DockPopover } from '@type/dock'
export {
  markScreenLoading,
  markScreenReady,
  useDockDeclaration,
  useResolvedDock
} from './declarations'
export {
  isDockPopoverLive,
  openDockPopover,
  pressDockPopover,
  useDockKeyNames,
  useDockPopover,
  useDockPopoverBinding,
  useDockPopoverOpener
} from './popovers'
export { popoverSide } from './popover-side'
export { portaledPanelKey } from './portaled-panel-key'
export { usePortaledPanel, type PanelPopover } from './use-portaled-panel'
export {
  dockSlotKey,
  type DockDeclaration,
  type DockKey,
  type DockMenuItem,
  type DockSlot
} from './resolve'
