import type { Page } from '@playwright/test'
import type { SeededUser } from '../../e2e/_fixtures'
import { DashboardView } from '../views/dashboard/dashboard-view.pw'
import { LoginDialog } from '../views/sections/login-dialog/login-dialog.pw'
import { WelcomeView } from '../views/welcome/welcome-view.pw'

export async function loginAs(page: Page, user: SeededUser) {
  const welcome = new WelcomeView(page)
  const dialog = new LoginDialog(page)

  await welcome.goto()
  await welcome.hero.login_button.click()
  await dialog.email.fill(user.email)
  await dialog.password.fill(user.password)
  await dialog.submit.click()
  await new DashboardView(page).root.waitFor()
}

export async function seedDeck(user: SeededUser, title: string) {
  const { data, error } = await user.client.from('decks').insert({ title }).select().single()
  if (error) throw error
  return data
}
