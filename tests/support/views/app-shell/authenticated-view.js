import Authenticated from '@/views/app-shell/authenticated.vue'
import NavBarComponent from '@/views/app-shell/nav-bar/index.vue'
import TaroPhone from '@/components/taro-phone/index.vue'
import { Dock } from '@/components/dock'
import { TaroPhoneDockChip } from '@/components/taro-phone'
import { RouterView } from 'vue-router'
import { Section } from '@tests/support/vtu/section'
import { View } from '@tests/support/vtu/view'
import {
  AUTHENTICATED,
  PAGE_SCROLL_REGION,
  ROUTE_CONTAINER,
  ROUTE_SKELETON_OVERLAY
} from './selectors.js'

class PageScrollRegion extends Section {
  static map = PAGE_SCROLL_REGION
}

class RouteContainer extends Section {
  static map = ROUTE_CONTAINER
}

class RouteSkeletonOverlay extends Section {
  static map = ROUTE_SKELETON_OVERLAY
}

export class AuthenticatedView extends View {
  static map = AUTHENTICATED
  static component = Authenticated

  scoped_to(scope) {
    return new AuthenticatedView(scope)
  }

  get nav_bar() {
    return this.child(NavBarComponent)
  }

  get taro_phone() {
    return this.child(TaroPhone)
  }

  get dock() {
    return this.child(Dock)
  }

  get taro_phone_dock_chip() {
    return this.child(TaroPhoneDockChip)
  }

  get router_view() {
    return this.child(RouterView)
  }

  route_component(Component) {
    return this.child(Component)
  }

  get page_scroll_region() {
    return new PageScrollRegion(this).root
  }

  get route_container() {
    return new RouteContainer(this).root
  }

  get route_skeleton_overlay() {
    return new RouteSkeletonOverlay(this).root
  }

  get main() {
    return this.find_in_root(`${this.block}__main`)
  }
}
