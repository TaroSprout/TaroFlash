import type { Page } from '@playwright/test'
import { PwSection } from './section'

export class PwView extends PwSection {
  static path = '/'

  readonly page: Page

  constructor(page: Page) {
    super(page)
    this.page = page
  }

  async goto(): Promise<void> {
    await this.page.goto((this.constructor as typeof PwView).path)
  }
}
