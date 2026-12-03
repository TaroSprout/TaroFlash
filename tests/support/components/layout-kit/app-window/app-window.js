import AppWindowComponent from '@/components/layout-kit/app-window/index.vue'
import ScrollRegionComponent from '@/components/layout-kit/scroll-region/index.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { APP_WINDOW, APP_WINDOW_CONTAINER, APP_WINDOW_ROOT } from './selectors.js'

class AppWindowRoot extends Section {
  static map = APP_WINDOW_ROOT
}

class AppWindowContainer extends Section {
  static map = APP_WINDOW_CONTAINER
}

export class AppWindow extends Section {
  static map = APP_WINDOW
  static component = AppWindowComponent

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

  get window_root() {
    return new AppWindowRoot(this.scope).root
  }

  root_as(block) {
    return new AppWindowRoot(this.scope, { block }).root
  }

  get container() {
    return new AppWindowContainer(this.scope).root
  }

  get close_button() {
    return this.child({ name: 'UiButton' })
  }

  get scroll_region() {
    return this.child(ScrollRegionComponent)
  }

  get close_slot() {
    return this.el('close-slot')
  }

  get header_slot() {
    return this.el('header-slot')
  }

  get header() {
    return this.el('header')
  }

  get header_content() {
    return this.el('header-content')
  }

  get header_fill() {
    return this.el('header-fill')
  }

  get rail_surface() {
    return this.el('rail-surface')
  }

  get body() {
    return this.el('body')
  }

  get footer() {
    return this.el('footer')
  }

  get rail() {
    return this.el('rail')
  }
}
