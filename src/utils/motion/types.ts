export type DriveOptions = {
  duration?: number
  ease?: string
  from?: number
  handBack?: boolean
  onSettled?: () => void
}

export type DrivenChange = {
  settled: Promise<void>
  cancel: () => void
}

export type Drive = (target: number, options?: DriveOptions) => DrivenChange
