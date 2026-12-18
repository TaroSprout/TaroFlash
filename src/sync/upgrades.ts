import { upgradesFromFiles } from '@/platform/database'
import journal from './sql/meta/_journal.json'

const files = import.meta.glob<string>('./sql/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true
})

export const changeUpgrades = upgradesFromFiles(journal, files)
