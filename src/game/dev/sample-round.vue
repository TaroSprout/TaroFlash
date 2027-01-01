<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import Game from '@/game/game.vue'
import type { ActionSet } from '@/game/input'
import type { Place } from '@/game/place'
import { useSessionScene } from '@/game/scenes/session/session-scene'
import { useTableScene } from '@/game/scenes/table/table-scene'
import type { SessionEffect } from '@/game/session/machine'
import { loadoutOf } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { useTableSpace, type Arrangement } from '@/game/stage'
import type { GoTo, Scene } from '@/game/use-game'
import logger from '@/utils/logger'
import { SAMPLE_BOXES } from './sample-boxes'
import { SAMPLE_CARDS } from './sample-cards'
import { openSampleMoons } from './sample-moons'
import { sampleRun } from './sample-run'

type SampleRoundProps = {
  opens_at?: Place
}

const { opens_at = { at: 'session', box_id: 'sample' } } = defineProps<SampleRoundProps>()

const SAMPLE_MOONS = { at: 'session', box_id: 'sample-moons' } as const satisfies Place

const boxes = shallowRef(SAMPLE_BOXES)
const space = useTableSpace()

function openScene(place: Place, goTo: GoTo): Scene | null {
  if (place.at === 'start') return null
  if (place.at !== 'session') return useTableScene({ boxes, space, opens_at: place, goTo })

  return place.box_id === SAMPLE_MOONS.box_id ? openSampleMoons() : openSampleSession(goTo)
}

function openSampleSession(goTo: GoTo): Scene {
  const now = new Date()
  const run = sampleRun()
  const held_ids = run.power_ups.map(({ id }) => id)
  const loadout = loadoutOf(run, held_ids)
  const { live, session, send } = useRun(run, { cards: SAMPLE_CARDS, now }, logEffect)
  const onFinish = () => goTo(SAMPLE_MOONS)
  const scene = useSessionScene({ live, session, send, cards: SAMPLE_CARDS, space, onFinish })
  const action_set = computed(() => studyActions(scene.arrangement.value))

  send({ type: 'slot', loadout })

  return { ...scene, action_set }
}

function studyActions(arrangement: Arrangement): ActionSet | null {
  const current = arrangement.find(({ onSwipe }) => onSwipe)

  if (!current) return null

  return {
    kind: 'studying',
    run: {
      flip: () => current.onTap?.(),
      pass: () => current.onSwipe?.('right'),
      fail: () => current.onSwipe?.('left')
    }
  }
}

function logEffect(effect: SessionEffect) {
  logger.info(effect.kind, effect)
}
</script>

<template>
  <game :opens_at="opens_at" :open-scene="openScene" />
</template>
