import { defineConfig } from '@playwright/test'
import standard from './playwright.config'
export default defineConfig({ ...standard, use: { ...standard.use, channel: 'msedge' } })
