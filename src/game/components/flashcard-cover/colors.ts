export type CoverColor = 'teal' | 'rust' | 'plum'

export const COVER_COLORS: Readonly<Record<CoverColor, string>> = {
  teal: 'bg-cover-teal text-cover-teal-blob',
  rust: 'bg-cover-rust text-cover-rust-blob',
  plum: 'bg-cover-plum text-cover-plum-blob'
}
