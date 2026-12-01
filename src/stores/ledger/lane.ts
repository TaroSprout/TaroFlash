import { defineStore } from 'pinia'

type Task<Result> = () => Promise<Result>

function settle(): void {}

export const useLedgerLane = defineStore('ledger-lane', () => {
  let tail: Promise<void> = Promise.resolve()

  function run<Result>(task: Task<Result>): Promise<Result> {
    const result = tail.then(task)

    tail = result.then(settle, settle)

    return result
  }

  return { run }
})
