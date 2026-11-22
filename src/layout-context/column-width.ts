import { computed, inject, provide, readonly, ref, type InjectionKey, type Ref } from 'vue'
import { COLUMN_TOKENS, type ColumnName, type KnownColumnToken } from '@/utils/width-lines'
import { measureColumn } from './measurers/column'

export type ColumnWidth = {
  width: Readonly<Ref<number>>
  atLeast: (token: KnownColumnToken) => Readonly<Ref<boolean>>
}

const COLUMN_KEYS: Record<ColumnName, InjectionKey<ColumnWidth>> = {
  content: Symbol('column-content'),
  dialog: Symbol('column-dialog'),
  window: Symbol('column-window'),
  reader: Symbol('column-reader')
}

function columnWidthOf(width: Readonly<Ref<number>>): ColumnWidth {
  function atLeast(token: KnownColumnToken) {
    return computed(() => width.value >= COLUMN_TOKENS[token])
  }

  return { width, atLeast }
}

export function provideColumn(
  el: Readonly<Ref<HTMLElement | null | undefined>>,
  column: ColumnName
): ColumnWidth {
  const measured = measureColumn(el)
  const column_width = columnWidthOf(measured)
  provide(COLUMN_KEYS[column], column_width)

  return column_width
}

export function useColumnWidth(column: ColumnName): ColumnWidth {
  const provided = inject(COLUMN_KEYS[column], null)

  if (provided) return provided

  const zero = ref(0)
  const unmeasured = readonly(zero)

  return columnWidthOf(unmeasured)
}
