import { upgradesFromFiles } from '@/platform/database'
import journal from './sql/meta/_journal.json'

export function changeUpgrades() {
  const files = import.meta.glob<string>('./sql/*.sql', {
    query: '?raw',
    import: 'default',
    eager: true
  })

  return upgradesFromFiles(journal, files)
}
