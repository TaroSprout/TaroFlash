import { gsap } from 'gsap'
import { h } from 'vue'
import { GameStage as GameStageComponent } from '@/game/stage'
import { Section } from '@tests/support/vtu/section'
import { GAME_STAGE } from './selectors.js'

export class GameStage extends Section {
  static map = GAME_STAGE
  static component = GameStageComponent

  static mount_scene(openScene) {
    let scene

    const Table = {
      setup() {
        scene = openScene()

        const { arrangement, row } = scene

        return () => h(GameStageComponent, { arrangement: arrangement.value, row: row.value })
      }
    }

    const stage = this.mount_within(Table, { attachTo: document.body })

    return { stage, scene }
  }

  get objects() {
    return this.all('object')
  }

  get between() {
    return this.el('between')
  }

  get dim() {
    return this.el('dim')
  }

  get layers() {
    return Array.from(this.root.element.children, (layer) =>
      layer === this.between.element ? 'between' : layer.textContent
    )
  }

  get order() {
    return this.objects.map((object) => object.text())
  }

  holding(SectionClass) {
    return this.objects.filter((object) => new SectionClass(object).exists)
  }

  object(name) {
    return name.element ?? this.objects.find((object) => object.text() === name).element
  }

  pose_of(name) {
    const read = gsap.getProperty(this.object(name))

    return { x: read('x'), y: read('y'), tilt: read('rotation'), scale: read('scale') }
  }

  moves_of(name) {
    const el = this.object(name)

    return gsap.getTweensOf(el).filter((tween) => tween.isActive() || tween.progress() < 1)
  }

  finish(name) {
    for (const move of this.moves_of(name)) move.progress(1)
  }
}
