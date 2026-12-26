import { chromium, webkit, expect } from '@playwright/test'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
const verify = expect.configure({ timeout: 15000 })
await mkdir('artifacts', { recursive: true })
const server = await preview({
  build: { outDir: 'mobile/www' },
  preview: { port: 4185, host: '127.0.0.1', strictPort: true },
})
try {
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch(engine === chromium ? { channel: 'chrome' } : {})
    try {
      for (const [width, height] of [
        [1194, 834],
        [820, 1180],
        [390, 844],
        [844, 390],
      ]) {
        const p = await b.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true })
        const errors = []
        p.on('pageerror', (e) => errors.push(e.message))
        await p.goto('http://127.0.0.1:4185')
        await verify(p.locator('.compass')).toBeVisible()
        const tap = (name) => p.getByRole('button', { name, exact: true }).tap({ timeout: 15000 })
        if (height > 500) await verify(p.locator('.stats')).toContainText('3.34 mW')
        await p.screenshot({ path: 'artifacts/' + engine.name() + width + '.png' })
        if (engine === chromium) {
          const c = await p.context().newCDPSession(p)
          const box = await p.locator('.webgl').boundingBox()
          const touch = (type, ...xs) =>
            c.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: xs.map((x, id) => ({
                id,
                x: box.x + box.width * x,
                y: box.y + box.height * 0.55,
              })),
            })
          const before = await p.locator('.webgl').screenshot()
          await touch('touchStart', 0.28, 0.72)
          for (let i = 1; i <= 6; i++) await touch('touchMove', 0.28 - i * 0.02, 0.72 + i * 0.02)
          await touch('touchEnd')
          expect(before.equals(await p.locator('.webgl').screenshot())).toBe(false)
          await tap('Reset camera (Home)')
        }
        await tap('Experiments')
        await p.locator('.experiment-row').filter({ hasText: 'Circular Aperture' }).first().tap()
        await verify(p.locator('.guide h3')).toHaveText('Circular Aperture')
        await tap('Analysis')
        await p.getByRole('button', { name: /Run sweep/ }).tap()
        await verify(p.locator('.sweep-log tbody tr')).toHaveCount(63)
        await tap('Back to bench')
        expect(errors).toEqual([])
        console.log(engine.name(), width, height, 'passed')
        await p.close()
      }
    } finally {
      await b.close()
    }
  }
} finally {
  await server.close()
}
