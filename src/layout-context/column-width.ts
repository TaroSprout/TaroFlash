import { computed, inject, provide, readonly, ref, type InjectionKey, type Ref } from 'vue'
import { COLUMN_TOKENS, type ColumnName, type KnownColumnToken } from '@/utils/width-lines'
import { measureColumn } from './measurers/column'

export type ColumnWidth = {
  width: Readonly<Ref<number>>
  atLeast: (token: KnownColumnToken) => Readonly<Ref<boolean>>
}

const column_keys = new Map<ColumnName, InjectionKey<ColumnWidth>>()

function keyOf(column: ColumnName): InjectionKey<ColumnWidth> {
  let key = column_keys.get(column)

  if (!key) {
    key = Symbol(`column-${column}`)
    column_keys.set(column, key)
  }

  return key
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
  const key = keyOf(column)

  provide(key, column_width)

  return column_width
}

export function useColumnWidth(column: ColumnName): ColumnWidth {
  const key = keyOf(column)
  const provided = inject(key, null)

  if (provided) return provided

  const zero = ref(0)
  const unmeasured = readonly(zero)

  return columnWidthOf(unmeasured)
}
