<script setup lang="ts">
import { useStudyScene } from '@/game/scenes/session/study-scene'
import type { SessionEffect } from '@/game/session/machine'
import { dealFrom, loadoutOf } from '@/game/session/run'
import { useSession } from '@/game/session/use-session'
import { GameStage, useTableSpace } from '@/game/stage'
import logger from '@/utils/logger'
import { SAMPLE_CARDS } from './sample-cards'
import { sampleRun } from './sample-run'

const now = new Date()
const run = sampleRun()
const held_ids = run.power_ups.map(({ id }) => id)
const loadout = loadoutOf(run, held_ids)
const round = dealFrom(run, { cards: SAMPLE_CARDS, now })
const space = useTableSpace()
const { session, send } = useSession(round, logEffect)
const arrangement = useStudyScene({ session, send, cards: SAMPLE_CARDS, space })

send({ type: 'slot', loadout })

function logEffect(effect: SessionEffect) {
  logger.info(effect.kind, effect)
}
</script>

<template>
  <game-stage v-if="space" :arrangement="arrangement" @vue:mounted="send({ type: 'start' })" />
</template>
