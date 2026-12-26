import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome' })
const dims = (process.argv.slice(2).length ? process.argv.slice(2) : ['1440x900']).map((s) =>
  s.split('x').map(Number),
)
try {
  const page = await browser.newPage({ viewport: { width: dims[0][0], height: dims[0][1] } })
  page.on('pageerror', (e) => console.log('ERROR', e))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 2000))
  })
  await page.goto(process.env.URL || 'http://127.0.0.1:5173')
  await page.waitForSelector('.compass', { timeout: 10000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready)
  await mkdir('artifacts', { recursive: true })
  for (const [width, height] of dims) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(300)
    console.log(
      width,
      height,
      await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => [c.width, c.height])),
    )
    await page.screenshot({ path: 'artifacts/' + width + 'x' + height + '.png' })
  }
} finally {
  await browser.close()
}
