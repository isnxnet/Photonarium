import { defineConfig } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import standard from './playwright.config'
export default defineConfig({
  ...standard,
  // Hosted Windows runners render large WebGL scenes on the CPU.
  ...(process.env.CI ? { timeout: 180_000, expect: { timeout: 20_000 } } : {}),
  webServer: undefined,
  use: { ...standard.use, baseURL: pathToFileURL('release/Photonarium.html').href, offline: true },
})
