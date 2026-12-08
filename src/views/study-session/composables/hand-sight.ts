import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'
import { inSight, observeSight, type Sighting, type SightWatch } from '@/layout-context'

const TILE = '[data-deal-tile]'
const SEEN = 'data-deal-seen'

export function useHandSight(scroller: Readonly<ShallowRef<HTMLElement | null>>) {
  let sight: SightWatch | undefined

  onMounted(watchTiles)
  onBeforeUnmount(() => sight?.disconnect())

  function watchTiles() {
    const root = scroller.value

    if (!root) return

    sight = observeSight(root, markTile)
    root.querySelectorAll(TILE).forEach((tile) => sight?.observe(tile))
  }
}

export function tileInSight(scroller: HTMLElement, tile: HTMLElement): boolean {
  const mark = tile.getAttribute(SEEN)

  if (mark !== null) return mark === 'true'

  return inSight(scroller, tile)
}

function markTile({ el, seen }: Sighting) {
  el.setAttribute(SEEN, `${seen}`)
}
