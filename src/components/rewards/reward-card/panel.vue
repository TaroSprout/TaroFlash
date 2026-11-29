<script setup lang="ts">
defineSlots<{
  default?: () => unknown
}>()
</script>

<template>
  <div class="absolute inset-(--card-margin)">
    <div
      data-testid="reward-card__panel"
      class="reward-card-panel absolute inset-0 [background:var(--card-panel)]"
    >
      <div class="absolute inset-0 flex items-center justify-center">
        <div
          data-testid="reward-card__medal"
          class="flex h-[calc(var(--cw)*0.48)] w-[calc(var(--cw)*0.5)] items-center justify-center text-(--card-medal)"
        >
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reward-card-panel {
  --r: calc(var(--cw) * 0.163);
  --c1: calc(var(--cw) * 0.315);
  --c2: calc(var(--cw) * 0.24);
  --c3: calc(var(--cw) * 0.187);
  --c4: calc(var(--cw) * 0.053);
  --c5: calc(var(--cw) * 0.2455);
  --c6: calc(var(--cw) * 0.0133);

  clip-path: polygon(
    0 var(--r),
    calc(var(--r) * 0.0761) calc(var(--r) * 0.6173),
    calc(var(--r) * 0.2929) calc(var(--r) * 0.2929),
    calc(var(--r) * 0.6173) calc(var(--r) * 0.0761),
    var(--r) 0,
    calc(100% - var(--c1)) 0,
    calc(100% - var(--c5)) var(--c6),
    calc(100% - var(--c3)) var(--c4),
    calc(100% - var(--c4)) var(--c3),
    calc(100% - var(--c6)) var(--c5),
    100% var(--c1),
    100% calc(100% - var(--r)),
    calc(100% - var(--r) * 0.0761) calc(100% - var(--r) * 0.6173),
    calc(100% - var(--r) * 0.2929) calc(100% - var(--r) * 0.2929),
    calc(100% - var(--r) * 0.6173) calc(100% - var(--r) * 0.0761),
    calc(100% - var(--r)) 100%,
    var(--c1) 100%,
    var(--c5) calc(100% - var(--c6)),
    var(--c3) calc(100% - var(--c4)),
    var(--c4) calc(100% - var(--c3)),
    var(--c6) calc(100% - var(--c5)),
    0 calc(100% - var(--c1))
  );
  clip-path: shape(
    from var(--r) 0,
    line to calc(100% - var(--c1)) 0,
    curve to calc(100% - var(--c3)) var(--c4) with calc(100% - var(--c2)) 0,
    line to calc(100% - var(--c4)) var(--c3),
    curve to 100% var(--c1) with 100% var(--c2),
    line to 100% calc(100% - var(--r)),
    arc to calc(100% - var(--r)) 100% of var(--r) cw,
    line to var(--c1) 100%,
    curve to var(--c3) calc(100% - var(--c4)) with var(--c2) 100%,
    line to var(--c4) calc(100% - var(--c3)),
    curve to 0 calc(100% - var(--c1)) with 0 calc(100% - var(--c2)),
    line to 0 var(--r),
    arc to var(--r) 0 of var(--r) cw,
    close
  );
}
</style>
