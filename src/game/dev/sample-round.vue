<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import Game from '@/game/game.vue'
import type { ActionSet } from '@/game/input'
import type { Place } from '@/game/place'
import { useBoxScene } from '@/game/scenes/box/box-scene'
import { pileRight } from '@/game/scenes/session/pile'
import { useSessionScene } from '@/game/scenes/session/session-scene'
import { useTableScene } from '@/game/scenes/table/table-scene'
import type { Session, SessionEffect } from '@/game/session/machine'
import { loadoutOf, type LiveRun } from '@/game/session/run'
import { useRun } from '@/game/session/use-run'
import {
  centreSpot,
  footSpot,
  useTableSpace,
  type Arrangement,
  type TableSpace
} from '@/game/stage'
import type { GoTo, Scene, SceneAction, SceneCounts, SceneLine } from '@/game/use-game'
import { t } from '@/i18n'
import logger from '@/utils/logger'
import { formatCount } from '@/utils/number'
import { SAMPLE_BOXES } from './sample-boxes'
import { SAMPLE_CARDS } from './sample-cards'
import { openSampleMoons } from './sample-moons'
import { SAMPLE_BEADS, sampleRun } from './sample-run'

type SampleRoundProps = {
  opens_at?: Place
}

const { opens_at = { at: 'session', box_id: 'sample' } } = defineProps<SampleRoundProps>()

const SAMPLE_MOONS = { at: 'session', box_id: 'sample-moons' } as const satisfies Place

function openScene(place: Place, goTo: GoTo): Scene | null {
  if (place.at === 'table') return openSampleTable(goTo, place.box_id)
  if (place.at === 'box') return openSampleBox(goTo, place.box_id)
  if (place.at !== 'session') return null

  return place.box_id === SAMPLE_MOONS.box_id ? openSampleMoons() : openSampleSession(goTo)
}

function openSampleTable(goTo: GoTo, starts_on?: string): Scene {
  const boxes = shallowRef(SAMPLE_BOXES)
  const space = useTableSpace()

  return useTableScene({ boxes, starts_on, space, goTo })
}

function openSampleBox(goTo: GoTo, box_id: string): Scene {
  const boxes = shallowRef(SAMPLE_BOXES)
  const space = useTableSpace()

  return useBoxScene({ boxes, box_id, space, goTo })
}

function openSampleSession(goTo: GoTo): Scene {
  const now = new Date()
  const run = sampleRun()
  const held_ids = run.power_ups.map(({ id }) => id)
  const loadout = loadoutOf(run, held_ids)
  const space = useTableSpace()
  const { live, session, send } = useRun(run, { cards: SAMPLE_CARDS, now }, logEffect)
  const scene = useSessionScene({ live, session, send, cards: SAMPLE_CARDS, space })

  const action = computed(
    () => scene.action?.value ?? endingAction(session.value, space.value, goTo)
  )
  const line = computed(() => scene.line?.value ?? missedLine(live.value, space.value))
  const counts = computed(() => sampleCounts(live.value))
  const action_set = computed(() => studyActions(scene.arrangement.value))

  send({ type: 'slot', loadout })

  return { ...scene, action, line, counts, action_set }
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

function endingAction(session: Session, space: TableSpace | null, goTo: GoTo): SceneAction | null {
  if (!space || session.phase !== 'ended') return null

  return {
    label: session.result.cleared ? 'Collect' : 'Leave',
    spot: footSpot(space),
    onPress: () => goTo(SAMPLE_MOONS)
  }
}

function missedLine({ run, session }: LiveRun, space: TableSpace | null): SceneLine | null {
  if (!space || session.phase !== 'ended' || session.result.cleared) return null

  const [{ animal }] = run.dealt
  const name = t(`animal-card.${animal}.name`)
  const target = formatCount(session.result.target)
  const whole_score = Math.floor(session.result.score)
  const score = formatCount(whole_score)

  return {
    thoughts: [
      [{ text: `${name} asked ` }, { text: target, tone: 'target' }, { text: '.' }],
      [{ text: `It got ${score}.` }]
    ],
    over: centreSpot(space, { has_loadout: false }).x,
    cards_right: pileRight(space)
  }
}

function sampleCounts({ run, session }: LiveRun): SceneCounts | null {
  if (session.phase === 'ended' || session.phase === 'left') return null

  return { beads: SAMPLE_BEADS, fortune: run.fortune }
}

function logEffect(effect: SessionEffect) {
  logger.info(effect.kind, effect)
}
</script>

<template>
  <game :opens_at="opens_at" :open-scene="openScene" />
</template>
