import CapabilityRowComponent from '@/views/admin/capabilities-page/capability-row.vue'
import AvatarImageComponent from '@/components/member/avatar-image.vue'
import { Section } from '@tests/support/vtu/section'
import { OptionGroup } from '@tests/support/components/ui-kit/option-group/option-group.js'
import { CAPABILITY_ROW } from './selectors.js'

export class CapabilitySearchResult extends Section {
  static map = CAPABILITY_ROW

  get name() {
    return this.el('search-result-name')
  }

  get email() {
    return this.el('search-result-email')
  }

  get avatar() {
    return this.child(AvatarImageComponent)
  }
}

export class CapabilityRow extends Section {
  static map = CAPABILITY_ROW
  static component = CapabilityRowComponent

  get state() {
    return this.el('state')
  }

  get state_options() {
    return new OptionGroup(() => this.state, { rootless: true }).options
  }

  get editor() {
    return this.el('editor')
  }

  get search_field() {
    const matches = this.all('search-input')

    return matches[matches.length - 1]
  }

  get search_results() {
    return this.el('search-results')
  }

  get search_result() {
    return new CapabilitySearchResult(this, { root: this.testid('search-result') })
  }

  get search_result_names() {
    return this.all('search-result-name')
  }

  get no_results() {
    return this.el('no-results')
  }

  get granted_skeleton() {
    return this.el('granted-skeleton')
  }

  get granted_empty() {
    return this.el('granted-empty')
  }

  get granted_list() {
    return this.el('granted-list')
  }

  get granted_item() {
    return this.el('granted-item')
  }

  get remove_button() {
    return this.el('remove-button')
  }
}
