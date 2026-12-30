import { gsap } from 'gsap'
import { GameStage as GameStageComponent } from '@/game/stage'
import { Section } from '@tests/support/vtu/section'
import { GAME_STAGE } from './selectors.js'

export class GameStage extends Section {
  static map = GAME_STAGE
  static component = GameStageComponent

  get objects() {
    return this.all('object')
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
