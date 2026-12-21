import type { Database } from './types'

export async function closeOnFailure<Result>(
  db: Database,
  step: () => Promise<Result>
): Promise<Result> {
  try {
    return await step()
  } catch (error) {
    await db.close().catch(() => undefined)
    throw error
  }
}
