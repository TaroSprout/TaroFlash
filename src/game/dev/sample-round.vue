<script setup lang="ts">
import { computed } from 'vue'
import Game from '@/game/game.vue'
import type { Place } from '@/game/place'
import { useStudyScene } from '@/game/scenes/session/study-scene'
import type { Session, SessionEffect } from '@/game/session/machine'
import { loadoutOf } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import { footSpot, useTableSpace, type TableSpace } from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import logger from '@/utils/logger'
import { SAMPLE_CARDS } from './sample-cards'
import { sampleRun } from './sample-run'

const SAMPLE_SESSION: Place = { at: 'session', box_id: 'sample' }

function openScene({ at }: Place, goTo: GoTo): Scene | null {
  return at === 'session' ? openSampleSession(goTo) : null
}

function openSampleSession(goTo: GoTo): Scene {
  const now = new Date()
  const run = sampleRun()
  const held_ids = run.power_ups.map(({ id }) => id)
  const loadout = loadoutOf(run, held_ids)
  const space = useTableSpace()
  const { session, send } = useRun(run, { cards: SAMPLE_CARDS, now }, logEffect)
  const arrangement = useStudyScene({ session, send, cards: SAMPLE_CARDS, space })
  const action = computed(() => endingAction(session.value, space.value, goTo))

  send({ type: 'slot', loadout })

  return { arrangement, action, onDrawn: () => send({ type: 'start' }) }
}

function endingAction(session: Session, space: TableSpace | null, goTo: GoTo): SceneAction | null {
  if (!space || session.phase !== 'ended') return null

  return {
    label: session.result.cleared ? 'Collect' : 'Leave',
    spot: footSpot(space),
    onPress: () => goTo({ at: 'table' })
  }
}

function logEffect(effect: SessionEffect) {
  logger.info(effect.kind, effect)
}
</script>

<template>
  <game :opens_at="SAMPLE_SESSION" :open-scene="openScene" />
</template>
