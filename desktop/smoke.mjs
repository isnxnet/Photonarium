import { _electron as electron, expect as base } from '@playwright/test'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const expect = base.configure({ timeout: 60000 })
const software = process.argv.includes('--software-gl')
const output = software ? 'artifacts/smoke.software' : 'artifacts/smoke'
await mkdir('artifacts', { recursive: true })
const profile = await mkdtemp(resolve('artifacts/smoke-profile-'))
const report = { platform: process.platform, arch: process.arch, software, passed: false, errors: [] }
let app, page
try {
  app = await electron.launch({
    executablePath: resolve(process.argv[2]),
    // Opt-in for isolated offline tests on GPU-less runners only.
    args: [
      '--user-data-dir=' + profile,
      ...(software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
    ],
    timeout: 60000,
  })
  page = await app.firstWindow({ timeout: 60000 })
  page.on('pageerror', (e) => report.errors.push(e.message))
  assert.ok(await app.evaluate(({ app }) => app.isPackaged))
  await app.context().setOffline(true)
  await page.reload()
  await expect(page.locator('.stats')).toContainText('3.34 mW')
  report.gpu = await app.evaluate(({ app }) => app.getGPUFeatureStatus())
  await expect(page.locator('.compass, .webgl-error').first()).toBeVisible()
  if (await page.locator('.webgl-error').isVisible()) {
    report.startupError = await page.locator('.webgl-error').innerText()
    report.contextUnavailable = await page.evaluate(() => !document.createElement('canvas').getContext('webgl2'))
    throw Error(report.startupError)
  }
  await expect(page.locator('.compass')).toBeVisible()
  report.renderer = await page.locator('.webgl').evaluate((canvas) => {
    const gl = canvas.getContext('webgl2')
    if (!gl || gl.isContextLost()) throw Error('WebGL2 unavailable')
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  })
  await page.getByRole('button', { name: 'Analysis', exact: true }).click()
  await page.getByRole('button', { name: /Run sweep/ }).click()
  await expect(page.locator('.sweep-log tbody tr')).toHaveCount(57)
  report.trials = 57
  await page.getByRole('button', { name: 'Back to bench', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles('examples/finite-detector.photonarium.json')
  await expect(page.locator('.stats')).toContainText('1.98 mW')
  await page.reload()
  await expect(page.locator('.stats')).toContainText('1.98 mW')
  assert.deepEqual(report.errors, [])
  report.passed = true
} catch (error) {
  report.errors.push(String(error))
  throw error
} finally {
  console.log(report)
  await writeFile(output + '.json', JSON.stringify(report, null, 2))
  await page?.screenshot({ path: output + '.png', timeout: 10000 }).catch(console.warn)
  await app?.close()
}
