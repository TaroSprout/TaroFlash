import { toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useNoticeStore } from '@/stores/notice-store'

type ErrorNoticeArgs = Parameters<ReturnType<typeof useNoticeStore>['error']>

export function useQueryErrorNotice(
  error: MaybeRefOrGetter<unknown>,
  ...notice_args: ErrorNoticeArgs
): void {
  const notice = useNoticeStore()

  watch(
    () => toValue(error),
    (err) => {
      if (err) notice.error(...notice_args)
    }
  )
}
