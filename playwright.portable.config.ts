import { defineConfig } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import standard from './playwright.config'
export default defineConfig({
  ...standard,
  webServer: undefined,
  use: { ...standard.use, baseURL: pathToFileURL('release/Photonarium.html').href, offline: true },
})
