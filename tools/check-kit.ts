import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, expect as baseExpect } from '@playwright/test'
import { experiment, guides } from '../src/lab/experiments'
import { parse } from '../src/lab/files'
import { sampleCount, suggested, sweepRow, type Series } from '../src/lab/sweep'
import { guideReport } from './guide-report'

// Check the extracted package as a user receives it. All project loads and
// result exports go through the UI. No app internals are exposed to the page.
const expect = process.env.CI ? baseExpect.configure({ timeout: 20_000 }) : baseExpect
const checkGuides = process.argv.includes('--guides')
const root = resolve(
  process.argv.slice(2).find((arg) => arg !== '--guides') ?? (checkGuides ? 'release' : 'artifacts/kit'),
)
const dir = join(root, 'examples')
const cases = checkGuides
  ? guides.map((g) => g.id)
  : (await readdir(dir)).filter((name) => name.endsWith('.photonarium.json')).sort()
assert.equal(cases.length, checkGuides ? guides.length : 5)
await mkdir('artifacts', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    offline: true,
    acceptDownloads: true,
    viewport: { width: 1440, height: 900 },
  })
  const failures: string[] = []
  const rows = []
  const results: Series[] = []
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) failures.push(r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(m.text())
  })
  await page.goto(pathToFileURL(join(root, 'Photonarium.html')).href)
  await expect(page.locator('.compass')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  if (!checkGuides) await page.screenshot({ path: 'artifacts/kit-start.png' })
  for (const [index, name] of cases.entries()) {
    const path = join(dir, name)
    const setup = checkGuides ? experiment(name) : parse(await readFile(path, 'utf8'))
    const config = setup.analysis.sweep ?? suggested(setup)!
    const count = sampleCount(config)
    if (checkGuides) {
      await click('Experiments')
      const options = page.locator('.experiment-row')
      await expect(options).toHaveCount(guides.length)
      await options.nth(index).click()
      await expect(page.locator('.guide h3')).toHaveText(setup.title)
    } else await page.locator('input[type=file]').setInputFiles(path)
    await expect(page.locator('.project-title')).toContainText(setup.title)
    if (setup.analysis.chart === 'log') await expect(page.locator('.log tbody tr').first()).toBeVisible()
    else await expect(page.locator('.stats')).toBeVisible()
    if (name === 'finite-detector.photonarium.json')
      await page.screenshot({ path: 'artifacts/finite-detector.png' })
    await click('Analysis')
    await page.getByRole('button', { name: /Run sweep/ }).click()
    await expect(page.locator('.sweep-log tbody tr')).toHaveCount(count)
    await expect(page.locator('.results-head')).toContainText(setup.title)
    if (name === 'achromat') await page.screenshot({ path: 'artifacts/guide-achromat.png' })
    await click('Export sweep')
    const [download] = await Promise.all([page.waitForEvent('download'), click('JSON data')])
    const { result }: { result: Series } = JSON.parse(await readFile(await download.path(), 'utf8'))
    assert.equal(result.rows.length, count)
    assert.deepEqual(result.config, config)
    assert.equal(result.title, setup.title)
    let max_difference = 0
    for (const [i, measurement] of result.rows.entries()) {
      const expected = sweepRow(setup, config, i)
      assert.equal(measurement.x, expected.x)
      assert.ok(measurement.y !== null && expected.y !== null)
      assert.equal(measurement.reason, expected.reason)
      if (checkGuides) assert.equal(measurement.reason, undefined)
      if (expected.theory === undefined) assert.equal(measurement.theory, undefined)
      else
        assert.ok(
          measurement.theory !== undefined && Math.abs(measurement.theory - expected.theory) < 1e-9,
          name + ' reference row ' + i,
        )
      const residual = Math.abs(measurement.y - expected.y)
      max_difference = Math.max(max_difference, residual)
      assert.ok(residual < 1e-9, name + ' row ' + i + ' differs by ' + residual)
    }
    rows.push({ name, count, unit: result.yUnit, max_difference })
    if (checkGuides) results.push(result)
    await click('Back to bench')
  }
  assert.deepEqual(failures, [])
  const report = {
    browser: browser.version(),
    offline: true,
    rows,
    total: rows.reduce((n, r) => n + r.count, 0),
  }
  console.log(report)
  if (checkGuides) await guideReport(results)
  else assert.equal(report.total, 871)
  await writeFile(
    'artifacts/' + (checkGuides ? 'guides' : 'kit') + '-verification.json',
    JSON.stringify(report, null, 2) + '\n',
  )
} finally {
  await browser.close()
}
