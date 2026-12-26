import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 1000))
  })
  await page.goto('http://127.0.0.1:5173')
  await page.waitForSelector('.compass')
  await page.evaluate(() => document.fonts.ready)
  await mkdir('artifacts', { recursive: true })
  for (const [name, action] of [
    ['main', ''],
    ['move', 'Move (G)'],
    ['rotate', 'Rotate (R)'],
    ['select', 'Select and drag (V)'],
    ['bright', 'Engineering light'],
    ['labels', 'Toggle component labels (L)'],
    ['settings', 'Lab settings'],
    ['experiments', 'Experiments'],
    ['help', 'Controls and help (?)'],
  ]) {
    if (action) await page.getByRole('button', { name: action, exact: true }).click()
    await page.waitForTimeout(170)
    await page.screenshot({ path: 'artifacts/' + name + '.png' })
    if (['settings', 'experiments', 'help'].includes(name)) await page.keyboard.press('Escape')
  }
} finally {
  await browser.close()
}
