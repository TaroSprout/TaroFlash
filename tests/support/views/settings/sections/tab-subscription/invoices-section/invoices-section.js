import InvoicesSectionComponent from '@/views/settings/tab-subscription/invoices-section.vue'
import { Section } from '@tests/support/vtu/section'
import { INVOICES_SECTION } from './selectors.js'

export class InvoicesSection extends Section {
  static map = INVOICES_SECTION
  static component = InvoicesSectionComponent

  get loading() {
    return this.el('invoices-loading')
  }

  get empty() {
    return this.el('invoices-empty')
  }

  get list() {
    return this.el('invoices-list')
  }

  invoice(id) {
    return this.keyed('invoice-', id)
  }

  invoice_link(id) {
    return this.keyed('invoice-link-', id)
  }
}
