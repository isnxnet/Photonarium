import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
const server = await preview({ preview: { port: 4174, strictPort: true, host: '127.0.0.1', open: false } })
const headed = process.argv.includes('--headed')
const diagnostic = process.argv.includes('--diagnostic')
const slow = process.argv.includes('--cpu4')
const fast = process.argv.includes('--performance')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: !headed,
  args: ['--window-size=1480,1020'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  if (slow) {
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const display = async () => {
    if (!fast) return
    await click('Lab settings')
    await page.getByRole('combobox', { name: 'Quality', exact: true }).selectOption('fast')
    await click('Close dialog')
  }
  if (diagnostic)
    await page.addInitScript(() => {
      window.glEvents = {}
      window.glBalance = {}
      const handles = new WeakSet()
      for (const type of [
        'Program',
        'Texture',
        'Buffer',
        'VertexArray',
        'Framebuffer',
        'Renderbuffer',
        'Shader',
      ]) {
        window.glBalance[type] = 0
        for (const op of ['create', 'delete']) {
          const k = op + type
          const original = WebGL2RenderingContext.prototype[k]
          WebGL2RenderingContext.prototype[k] = function (...args) {
            window.glEvents[k] = (window.glEvents[k] || 0) + 1
            const result = original.apply(this, args)
            if (op === 'create' && result) {
              handles.add(result)
              window.glBalance[type]++
            } else if (op === 'delete' && handles.delete(args[0])) window.glBalance[type]--
            return result
          }
        }
      }
      window.overruns = []
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.overruns.push({
            duration: entry.duration,
            scripts: entry.scripts
              .filter((s) => s.duration > 10)
              .map((s) => [s.invoker, s.sourceFunctionName, s.sourceCharPosition, s.duration]),
          })
        }
      }).observe({ type: 'long-animation-frame' })
    })
  const start = performance.now()
  await page.goto('http://127.0.0.1:4174')
  await page.waitForSelector('.compass')
  const load = performance.now() - start
  await display()
  const output = {
    browser: browser.version(),
    platform: os.platform(),
    cpu: os.cpus()[0].model,
    mode: headed ? 'headed' : 'headless',
    cpu_throttle: slow ? 4 : 1,
    quality: fast ? 'performance' : 'high',
    load_ms: Math.round(load),
  }
  Object.assign(
    output,
    await page.locator('.webgl').evaluate((c) => {
      const gl = c.getContext('webgl2')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        graphics: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL2',
        drawingBuffer: [c.width, c.height],
        viewport: [innerWidth, innerHeight],
      }
    }),
  )
  const rect = await page.locator('.webgl').boundingBox()
  const perf = async (name, x, y, dx, dy, frames = 130) => {
    await page.mouse.move(rect.x + rect.width * x, rect.y + rect.height * y)
    await page.mouse.down()
    await page.evaluate(() => {
      window.intervals = []
      window.slowTasks = []
      if (window.glEvents) {
        window.glEvents = {}
        window.overruns = []
      }
      const observedField = document.querySelector(
        'input[aria-label="Wavelength"], input[aria-label="X position"]',
      )
      window.observed = new Set()
      window.perfObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.slowTasks.push(entry.duration)
      })
      window.perfObserver.observe({ type: 'longtask' })
      let last
      const step = (t) => {
        if (last !== undefined) window.intervals.push(t - last)
        last = t
        if (observedField) window.observed.add(observedField.value)
        window.frame = requestAnimationFrame(step)
      }
      window.frame = requestAnimationFrame(step)
    })
    const t0 = performance.now()
    for (let i = 0; i <= frames; i++) {
      const a = (Math.PI * 2 * i) / frames
      await page.mouse.move(
        rect.x + rect.width * x + dx * Math.sin(a),
        rect.y + rect.height * y + dy * (1 - Math.cos(a)),
      )
    }
    await page.mouse.up()
    const ms = Math.round(performance.now() - t0)
    const stats = await page.evaluate(() => {
      cancelAnimationFrame(window.frame)
      for (const task of window.perfObserver.takeRecords()) window.slowTasks.push(task.duration)
      window.perfObserver.disconnect()
      const a = window.intervals.sort((a, b) => a - b)
      return {
        frames: a.length,
        distinct_input_values: window.observed.size,
        max_ms: +a.at(-1).toFixed(2),
        mean_ms: +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(2),
        median_ms: +a[Math.floor(0.5 * a.length)].toFixed(2),
        p95_ms: +a[Math.floor(0.95 * a.length)].toFixed(2),
        long_tasks: window.slowTasks,
        gl: window.glEvents,
        overruns: window.overruns,
      }
    })
    output[name] = { ...stats, actions: frames + 1, elapsed_ms: ms }
  }
  await page.waitForTimeout(300)
  await perf('orbit', 0.705, 0.728, 36, 24)
  await click('Reset camera (Home)')
  await page.waitForTimeout(180)
  await perf('drag', 0.445, 0.548, 56, 15)
  if (output.drag.distinct_input_values < 5) throw Error('The prism did not move across the board')
  output.final_x_mm = await page.getByLabel('X position', { exact: true }).inputValue()
  await click('Undo (Ctrl Z)')
  await click('Analysis')
  const btn = page.getByRole('button', { name: /Run sweep/ })
  await btn.waitFor()
  const t0 = performance.now()
  await btn.click()
  await page.locator('.sweep-log tbody tr').first().waitFor()
  output.sweep_ms = Math.round(performance.now() - t0)
  output.trials = await page.locator('.sweep-log tbody tr').count()
  if (output.trials !== 57) throw Error('The reference sweep changed')
  if (process.argv.includes('--extended')) {
    await click('Back to bench')
    for (const [name, title] of [
      ['airy_edit', 'Circular Aperture'],
      ['gaussian_edit', 'Gaussian Beam Propagation'],
      ['slit_edit', 'Young’s Double Slit'],
    ]) {
      await click('Experiments')
      await page.locator('.experiment-row').filter({ hasText: title }).first().click()
      await click('Hide guide')
      await display()
      await click('Scene')
      await page.locator('.scene-row').first().locator('button').first().click()
      const slider = page.getByRole('slider', { name: 'Wavelength slider' })
      await slider.scrollIntoViewIfNeeded()
      const r = await slider.boundingBox()
      await page.waitForTimeout(200)
      await perf(
        name,
        (r.x + 0.5 * r.width - rect.x) / rect.width,
        (r.y + 0.5 * r.height - rect.y) / rect.height,
        0.35 * r.width,
        0,
        55,
      )
      output[name].wavelength = await page
        .getByRole('spinbutton', { name: 'Wavelength', exact: true })
        .inputValue()
      if (output[name].distinct_input_values < 10) throw Error('Too few wavelength edits on ' + title)
      await page.waitForTimeout(80)
    }
  }
  if (diagnostic) {
    // Explicit create/delete accounting across complete gallery cycles. This
    // reports application calls only, never GPU bytes or garbage collection.
    if (!process.argv.includes('--extended')) await click('Back to bench')
    const passes = []
    for (let pass = 0; pass < 3; pass++) {
      await click('Experiments')
      const rows = page.locator('.experiment-row')
      const guides = await rows.count()
      if (!guides) throw Error('No guides visible')
      for (let i = 0; i < guides; i++) {
        if (i) await click('Experiments')
        await rows.nth(i).click()
        await page.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
        )
      }
      passes.push({ guides, resources: await page.evaluate(() => window.glBalance) })
    }
    output.gallery = passes
  }
  await mkdir('artifacts', { recursive: true })
  console.log(JSON.stringify(output, null, 2))
  await writeFile(
    'artifacts/performance-' +
      (diagnostic ? 'diagnostic-' : '') +
      (slow ? 'cpu4-' : '') +
      (fast ? 'fast-' : '') +
      output.mode +
      '.json',
    JSON.stringify(output, null, 2),
  )
} finally {
  await browser.close()
  await server.close()
}
