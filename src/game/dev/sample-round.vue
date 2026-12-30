<script setup lang="ts">
import Game from '@/game/game.vue'
import type { Place } from '@/game/place'
import { useStudyScene } from '@/game/scenes/session/study-scene'
import type { SessionEffect } from '@/game/session/machine'
import { dealFrom, loadoutOf } from '@/game/session/run'
import { useSession } from '@/game/session/use-session'
import { useTableSpace } from '@/game/stage'
import type { Scene } from '@/game/use-game'
import logger from '@/utils/logger'
import { SAMPLE_CARDS } from './sample-cards'
import { sampleRun } from './sample-run'

const SAMPLE_SESSION: Place = { at: 'session', box_id: 'sample' }

function openScene({ at }: Place): Scene | null {
  return at === 'session' ? openSampleSession() : null
}

function openSampleSession(): Scene {
  const now = new Date()
  const run = sampleRun()
  const held_ids = run.power_ups.map(({ id }) => id)
  const loadout = loadoutOf(run, held_ids)
  const round = dealFrom(run, { cards: SAMPLE_CARDS, now })
  const space = useTableSpace()
  const { session, send } = useSession(round, logEffect)
  const arrangement = useStudyScene({ session, send, cards: SAMPLE_CARDS, space })

  send({ type: 'slot', loadout })

  return { arrangement, onDrawn: () => send({ type: 'start' }) }
}

function logEffect(effect: SessionEffect) {
  logger.info(effect.kind, effect)
}
</script>

<template>
  <game :opens_at="SAMPLE_SESSION" :open-scene="openScene" />
</template>
