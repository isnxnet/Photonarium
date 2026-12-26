import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 820 } })
  page.on('pageerror', (e) => console.log('ERROR', e))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1000))
  })
  await page.goto('http://127.0.0.1:5173')
  await page.waitForSelector('.compass')
  await page.evaluate(() => document.fonts.ready)
  await mkdir('artifacts', { recursive: true })
  await page.getByRole('button', { name: 'Experiments', exact: true }).click()
  const count = await page.locator('.experiment-row').count()
  for (let i = 0; i < count; i++) {
    if (i) await page.getByRole('button', { name: 'Experiments', exact: true }).click()
    const row = page.locator('.experiment-row').nth(i)
    console.log(i, await row.locator('h3').textContent())
    await row.click()
    await page.waitForTimeout(160)
    if (process.env.FULL) await page.screenshot({ path: 'artifacts/guide' + i + '.png' })
    else await page.locator('.viewport').screenshot({ path: 'artifacts/guide' + i + '.png' })
  }
} finally {
  await browser.close()
}
