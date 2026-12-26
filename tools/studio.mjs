import { chromium } from '@playwright/test'
import { writeFile, mkdir } from 'node:fs/promises'
const preview = process.argv.includes('--thumbnails')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: Number(process.env.WIDTH || 1000), height: Number(process.env.HEIGHT || 640) },
  })
  page.on('console', (m) => console.log(m.text().slice(0, 1500)))
  page.on('pageerror', (e) => console.error(e))
  await page.goto(
    'http://127.0.0.1:5173/tools/studio.html?' +
      (preview ? 'preview' : 'experiment=' + (process.env.EXP || '')),
  )
  if (preview) {
    await page.waitForFunction(() => window.images)
    const imgs = await page.evaluate(() => window.images)
    await mkdir('public/components', { recursive: true })
    for (const [kind, url] of Object.entries(imgs))
      await writeFile('public/components/' + kind + '.webp', Buffer.from(url.split(',')[1], 'base64'))
  } else {
    await page.waitForFunction(() => !!window.draw)
    const settings = JSON.parse(process.env.POSES || '[[]]')
    await mkdir('artifacts', { recursive: true })
    for (let i = 0; i < settings.length; i++) {
      console.log(await page.evaluate((args) => window.draw(...args), settings[i]))
      await page.screenshot({ path: 'artifacts/view' + i + '.png' })
    }
  }
} finally {
  await browser.close()
}
