<script setup lang="ts">
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'
import { useI18n } from 'vue-i18n'
import type { SkippedImportLine } from '@/utils/card/csv'

defineProps<{
  lines: SkippedImportLine[]
}>()

const { t } = useI18n()
</script>

<template>
  <dialog-card data-testid="skipped-lines-dialog" size="sm">
    <dialog-card-header :title="t('deck-view.card-import.skipped-dialog.title')" />

    <scroll-region
      data-testid="skipped-lines-dialog__list"
      class="h-full flex flex-col"
      scroller_class="gap-2"
    >
      <div
        v-for="line in lines"
        :key="line.line"
        data-testid="skipped-lines-dialog__line"
        class="flex items-start gap-3 rounded-4 bg-well px-3 py-2"
      >
        <span
          data-testid="skipped-lines-dialog__line-number"
          class="shrink-0 rounded-2 bg-raised px-1.5 py-0.5 text-xs text-ink"
        >
          {{ line.line }}
        </span>

        <p data-testid="skipped-lines-dialog__line-text" class="skipped-line-text text-base">
          {{ line.text }}
        </p>
      </div>
    </scroll-region>
  </dialog-card>
</template>

<style scoped>
/* A long line wraps once, then trails off — the point is recognising which line
   it was, not reading all of it. */
.skipped-line-text {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;

  color: var(--color-ink);
  overflow-wrap: anywhere;
}
</style>
