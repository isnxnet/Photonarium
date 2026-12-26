import { defineConfig } from '@playwright/test'
import standard from './playwright.config'

export default defineConfig({
  ...standard,
  use: { ...standard.use, channel: undefined },
  projects: [
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
})
