<script setup lang="ts">
import { useStudyScene } from '@/game/scenes/session/study-scene'
import type { SessionEffect } from '@/game/session/machine'
import { dealRound } from '@/game/session/round'
import { useSession } from '@/game/session/use-session'
import { GameStage, useTableSpace } from '@/game/stage'
import logger from '@/utils/logger'
import { SAMPLE_CARDS } from './sample-cards'

const now = new Date()
const round = dealRound({ cards: SAMPLE_CARDS, stage: 1, moons: [], now })
const space = useTableSpace()
const { session, send } = useSession(round, logEffect)
const arrangement = useStudyScene({ session, send, cards: SAMPLE_CARDS, space })

function logEffect(effect: SessionEffect) {
  logger.info(effect.kind, effect)
}
</script>

<template>
  <game-stage v-if="space" :arrangement="arrangement" @vue:mounted="send({ type: 'start' })" />
</template>
