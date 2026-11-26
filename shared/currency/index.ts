const PAPERCLIP = 1000

export type Balance = {
  balance: number
  remainder: number
}

export function wholePaperclips(clips: number): number {
  return Math.floor(clips) * PAPERCLIP
}

export function addPaperclips({ balance, remainder }: Balance, amount: number): Balance {
  const total = remainder + amount
  const carried = Math.floor(total / PAPERCLIP)

  return { balance: balance + carried, remainder: total - carried * PAPERCLIP }
}

export function totalOf({ balance, remainder }: Balance): number {
  return balance * PAPERCLIP + remainder
}

export function clipsCrossed(before: number, amount: number): number {
  return Math.floor((before + amount) / PAPERCLIP) - Math.floor(before / PAPERCLIP)
}
