import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: ['./src/sync/tables/*.ts', './src/data/*/table.ts'],
  out: './src/sync/sql'
})
