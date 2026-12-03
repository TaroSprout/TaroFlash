import CheckoutComponent from '@/components/billing/checkout-modal/index.vue'
import CheckoutFooterComponent from '@/components/billing/checkout-modal/checkout-footer.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DIALOG_CARD } from '@tests/support/components/layout-kit/dialog-card/selectors.js'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { ScrollRegionParts } from '@tests/support/components/layout-kit/scroll-region/scroll-region.js'
import { CHECKOUT, CHECKOUT_IN_APP, CHECKOUT_IN_APP_ROOT, CHECKOUT_PARTS } from './selectors.js'

class DialogCardParts extends Section {
  static map = { ...DIALOG_CARD, rootless: true }

  get closes() {
    return this.all('close')
  }

  get close() {
    return this.el('close')
  }
}

class CheckoutCard extends Section {
  static map = CHECKOUT
}

class CheckoutInAppCard extends Section {
  static map = CHECKOUT_IN_APP_ROOT
}

export class CheckoutInApp extends Section {
  static map = CHECKOUT_IN_APP

  get card() {
    return new CheckoutInAppCard(this).root
  }

  get body() {
    return this.el('body')
  }

  get open_site() {
    return this.el('open-site')
  }

  get open_site_button() {
    const id = this.testid('open-site')

    return this.root
      .findAllComponents(UiButton)
      .find((button) => button.attributes('data-testid') === id)
  }
}

export class CheckoutScrollArea extends Section {
  static map = CHECKOUT_PARTS

  get body() {
    return this.el('body')
  }

  get footer() {
    return this.root.findComponent(CheckoutFooterComponent)
  }

  get header() {
    return new DialogCardHeader(this).root
  }

  get scroll_region() {
    return new ScrollRegionParts(this)
  }
}

export class CheckoutModal extends Section {
  static map = CHECKOUT_PARTS
  static component = CheckoutComponent

  get card() {
    return new CheckoutCard(this).root
  }

  get in_app() {
    return new CheckoutInApp(this)
  }

  get payment_element() {
    return this.el('payment-element')
  }

  get body() {
    return this.el('body')
  }

  get scroll_area() {
    return new CheckoutScrollArea(() => this.el('scroll-area'))
  }

  get header() {
    return new DialogCardHeader(this)
  }

  get header_start_close() {
    return new DialogCardParts(() => this.header.start).close
  }

  get closes() {
    return new DialogCardParts(this).closes
  }

  get scroll_handle() {
    return new ScrollRegionParts(this).handle
  }

  get footer() {
    return this.child(CheckoutFooterComponent)
  }

  get button() {
    return this.child(UiButton)
  }

  get success_view() {
    return this.child({ name: 'SuccessView' })
  }

  get dialog_card_body() {
    return this.child({ name: 'DialogCardBody' })
  }
}
