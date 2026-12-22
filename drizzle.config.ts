import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: ['./src/sync/tables/*.ts', './src/data/tables/*.ts'],
  out: './src/sync/sql'
})
