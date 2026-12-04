import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'

type Parse<Result> = (data: unknown, source: string) => Result

export async function callRpc<Result>(
  fn: string,
  args: Record<string, unknown>,
  parse: Parse<Result>
): Promise<Result> {
  const { data, error } = await supabase.rpc(fn, args)

  if (error) {
    const message = `${fn} failed: ${error.message}`

    logger.error(message)
    throw new Error(message)
  }

  return parse(data, fn)
}
