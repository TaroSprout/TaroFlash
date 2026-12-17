<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MoonKey } from '@shared/moons'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import MoonFace from './moon-face.vue'
import MoonPhase from './moon-phase.vue'
import MoonStar from './moon-star.vue'

type MoonCardProps = {
  moon: MoonKey
}

const { moon } = defineProps<MoonCardProps>()

const { t } = useI18n()

const SKY_STARS = [
  { x: 41, y: 43, size: 12 },
  { x: 60.5, y: 31.5, size: 7 },
  { x: 29.5, y: 64.5, size: 7 }
]

const ARC: { moon: MoonKey; x: number; y: number }[] = [
  { moon: 'new_moon', x: 49.89, y: 92.91 },
  { moon: 'crescent', x: 80.09, y: 63.75 },
  { moon: 'full_moon', x: 119.01, y: 48.02 },
  { moon: 'waning_moon', x: 160.99, y: 48.02 },
  { moon: 'eclipse', x: 199.91, y: 63.75 },
  { moon: 'blue_moon', x: 230.11, y: 92.91 }
]

const shows_left_cloud = computed(() => moon !== 'eclipse')
const shows_right_cloud = computed(() => moon !== 'eclipse' && moon !== 'crescent')
</script>

<template>
  <ui-card-frame>
    <div data-testid="moon-card" class="size-full overflow-hidden rounded-(--face-radius)">
      <svg viewBox="0 0 280 320" class="block size-full">
        <g data-testid="moon-card__art" aria-hidden="true">
          <rect width="280" height="320" class="fill-moon-sky" />

          <moon-star
            v-for="star in SKY_STARS"
            :key="`${star.x}-${star.y}`"
            :x="star.x"
            :y="star.y"
            :size="star.size"
            class="fill-white"
          />

          <circle cx="140" cy="156" r="110" class="fill-moon-halo" />

          <moon-face :moon="moon" />

          <path
            v-if="shows_left_cloud"
            transform="translate(20 176)"
            d="M0 9C18 8 28 0 48 0 70 0 86 5 116 6 98 8 84 14 58 14 36 14 20 10.5 0 9Z"
            class="fill-moon-cloud"
          />

          <path
            v-if="shows_right_cloud"
            transform="translate(191 142)"
            d="M0 6C15 5.5 27 0 45 0 56 0 62 3 71 3.5 63 5.5 47 9.5 31 9.5 18 9.5 11 7 0 6Z"
            class="fill-moon-cloud"
          />

          <g data-testid="moon-card__hills">
            <path
              d="M0 224C52 223 92 231 136 229 182 227 224 216 270 198 274 196.5 277 195 280 194V320H0Z"
              class="fill-moon-hill-far"
            />
            <path
              d="M0 204C50 205 94 232 146 243 186 251 222 254 280 254V320H0Z"
              class="fill-moon-hill-mid"
            />
            <path
              d="M0 259C66 259 118 255 166 249 206 244 238 239 280 239V320H0Z"
              class="fill-moon-hill-front"
            />
          </g>

          <g v-for="phase in ARC" :key="phase.moon" :transform="`translate(${phase.x} ${phase.y})`">
            <moon-phase :moon="phase.moon" :active="phase.moon === moon" />
          </g>
        </g>

        <text
          data-testid="moon-card__name"
          x="140"
          y="287"
          text-anchor="middle"
          font-size="29"
          class="fill-white font-display"
        >
          {{ t(`moon-card.${moon}.name`) }}
        </text>
      </svg>
    </div>
  </ui-card-frame>
</template>
