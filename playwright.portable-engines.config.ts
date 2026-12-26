import { defineConfig } from '@playwright/test'
import engines from './playwright.engines.config'
import portable from './playwright.portable.config'

// Additional offline targets share the self-contained file URL and have
// networking disabled. Keep the default portable check Chrome-only.
export default defineConfig({
  ...portable,
  use: { ...portable.use, channel: undefined },
  projects: [
    { name: 'edge', use: { browserName: 'chromium', channel: 'msedge' } },
    ...(engines.projects ?? []),
  ],
})
