import { test, expect } from './_fixtures'
import { loginAs, seedDeck } from '../support/actions/auth'
import { DashboardView } from '../support/views/dashboard/dashboard-view.pw'

test('authenticated user lands on the dashboard with their decks visible', async ({
  page,
  user
}) => {
  const deck = await seedDeck(user, 'E2E Smoke Deck')

  await loginAs(page, user)

  await expect(new DashboardView(page).root).toContainText(deck.title)
})
