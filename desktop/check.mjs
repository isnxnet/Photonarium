import { _electron as electron, expect } from '@playwright/test'
import { mkdir, mkdtemp, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
await mkdir('artifacts', { recursive: true })
const dir = await mkdtemp(resolve('artifacts/profile-'))
const app = await electron.launch({
  executablePath: resolve(process.argv[2] || 'packages/desktop/win-unpacked/Photonarium.exe'),
  args: ['--user-data-dir=' + dir],
  timeout: 45000,
})
try {
  const p = await app.firstWindow(),
    errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900))
  await expect(p.locator('.stats')).toContainText('3.34 mW')
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(800)
  const img = PNG.sync.read(await p.screenshot({ path: 'artifacts/native.png' }))
  const base = PNG.sync.read(await readFile('docs/bench.png'))
  if (img.width === base.width && img.height === base.height) {
    let diff = 0
    for (let i = 0; i < img.data.length; i++) diff += Math.abs(img.data[i] - base.data[i])
    console.log('Mean absolute channel change /255', diff / img.data.length)
  }
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  console.log(
    await app.evaluate(({ app }) => [
      process.versions.electron,
      app.getGPUFeatureStatus().webgl2,
      app.getAppMetrics().map((m) => [m.type, m.memory.workingSetSize]),
    ]),
  )
  console.log(
    await p.evaluate(() => {
      const gl = document.querySelector('.webgl').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  const box = await p.locator('.webgl').boundingBox()
  const x = box.x + box.width * 0.445,
    y = box.y + box.height * 0.548
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + 65, y + 25, { steps: 8 })
  await p.mouse.up()
  const field = p.getByRole('spinbutton', { name: 'X position', exact: true })
  await expect(field).not.toHaveValue('-34')
  console.log('Dragged to', await field.inputValue())
  await p.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
  await expect(field).toHaveValue('-34')
  await click('Analysis')
  const start = Date.now()
  await p.getByRole('button', { name: /Run sweep/ }).click()
  await expect(p.locator('.sweep-log tbody tr')).toHaveCount(57)
  console.log('Sweep ms', Date.now() - start)
  await click('Back to bench')
  await p.locator('input[type=file]').setInputFiles('examples/finite-detector.photonarium.json')
  await expect(p.locator('.stats')).toContainText('1.98 mW')
  await p.reload()
  await expect(p.locator('.stats')).toContainText('1.98 mW')
  expect(errors).toEqual([])
} finally {
  await app.close()
}
