import assert from 'node:assert/strict'
import { test } from 'node:test'
import { experiment, placed } from '../src/lab/experiments'
import { emptyProject } from '../src/lab/project'
import {
  gaussianDisk,
  gaussianInterval,
  gaussianRectangle,
  initialQ,
  lensQ,
  propagateQ,
} from '../src/physics/gaussian'
import { mm, nm, um } from '../src/physics/math'
import { detectorGrid } from '../src/physics/measure'
import { trace } from '../src/physics/trace'

function near(x: number, y: number, eps = 1e-12) {
  assert.ok(Math.abs(x - y) <= eps, x + ' vs ' + y)
}

test('normal-distribution fractions and exact Gaussian detector bin energy', () => {
  // σ = w/2. The central interval is ± one standard deviation.
  near(gaussianInterval(-1, 1, 2), 0.6826894921370859)
  near(gaussianInterval(-2, 2, 2), 0.9544997361036416)
  near(gaussianInterval(0, 12, 2), 0.5)
  near(gaussianRectangle(2, 4, 0, 0, 2), 0.6826894921370859 * 0.9544997361036416)
  near(gaussianRectangle(2, 4, 1, 0, 2), 0.9544997361036416 ** 2 / 2)
  const p = experiment('gaussian')
  const [source, detector] = p.parts
  source.params.waist = 5 * mm
  detector.params.width = 5 * mm
  detector.params.height = 10 * mm
  for (const offset of [0, 0.5 * mm, 2.5 * mm]) {
    detector.position[1] = offset
    const t = trace(p),
      field = t.fields[detector.id],
      grid = detectorGrid(t.readings[detector.id], detector, field)
    assert.equal(grid.unit, 'W/m²')
    const integrated =
      (grid.data.reduce((a, b) => a + b) * grid.width * grid.height) / (grid.cols * grid.rows)
    near(integrated, t.energy.detected)
    near(t.energy.escaped + t.energy.detected, t.emitted)
    near(t.energy.reference, 0)
    near(t.meters[detector.id].power, t.energy.detected)
    assert.ok(t.energy.detected < t.emitted)
  }
})
test('Gaussian disk integration for center, rim, narrow and broad beams', () => {
  near(gaussianDisk(1, 0, 1), 1 - Math.exp(-2))
  near(gaussianDisk(1, 0.25, 0.01), 1)
  // At the rim and w=2a the integral reduces to (1 − e^-1 I₀(1))/2.
  near(gaussianDisk(1, 1, 2), (1 - Math.exp(-1) * 1.2660658777520084) / 2, 1e-10)
  near(gaussianDisk(1, 1, 1e-5), 0.5, 2e-6)
  // Independent polar midpoint integration over the disk, centered on the detector.
  const n = 500
  let integral = 0
  for (let i = 0; i < n; i++) {
    const r = (i + 0.5) / n
    for (let j = 0; j < n; j++) {
      const angle = ((j + 0.5) * 2 * Math.PI) / n
      const d2 = r * r + 0.75 ** 2 - 2 * r * 0.75 * Math.cos(angle)
      integral += (4 * r * Math.exp((-2 * d2) / 0.4 ** 2)) / (0.4 ** 2 * n * n)
    }
  }
  near(gaussianDisk(1, 0.75, 0.4), integral, 2e-6)
  const p = emptyProject()
  p.parts = [
    placed('gaussian', -200, 0, 0, { waist: 5 * mm }),
    placed('photodiode', 200, 0, 0, { diameter: 10 * mm }),
  ]
  const t = trace(p),
    f = t.fields[p.parts[1].id]
  near(t.energy.detected / t.emitted, 1 - Math.exp(-2 * ((5 * mm) / f.radius!) ** 2))
  near(t.energy.detected + t.energy.escaped, t.emitted)
})
test('thin lens Fourier-plane transform, ABCD propagation and q reversibility', () => {
  const p = experiment('beam-waist')
  const [source, lens, det] = p.parts
  const f = lens.params.focal,
    w = source.params.wavelength
  for (const waist of [50 * um, 70 * um, 140 * um, 300 * um]) {
    source.params.waist = waist
    const t = trace(p)
    const expected = (w * f) / (Math.PI * waist)
    near(t.fields[det.id].radius!, expected)
    const q = t.segments.at(-1)!.beamQ!
    near(q.z, -f)
    near(q.rayleigh, (Math.PI * expected ** 2) / w)
    near(t.energy.detected, t.emitted)
  }
  const qIn = propagateQ(initialQ(100 * um, 532 * nm), 0.22)
  const qOut = lensQ(lensQ(qIn, 0.15), -0.15)
  near(qOut.z, qIn.z)
  near(qOut.rayleigh, qIn.rayleigh)
})
test('no inferred Gaussian detector power through a clipped, misaligned or thick lens path', () => {
  for (const extra of [
    placed('iris', 0, 0, 0, { opening: 0.1 * mm }),
    placed('convex', 0),
    placed('ideal', 0, 0.001),
  ]) {
    const p = experiment('gaussian')
    p.parts.splice(1, 0, extra)
    const t = trace(p)
    assert.ok(t.warnings.length > 0)
    assert.equal(t.fields[p.analysis.detector], undefined)
    assert.equal(t.meters[p.analysis.detector], undefined)
    near(t.energy.detected, 0)
    near(t.energy.reference + t.energy.omitted, t.emitted)
  }
})

test('outside the detector edge, a free beam still deposits power without inventing ray hits', () => {
  for (const kind of ['photodiode', 'screen']) {
    const p = emptyProject()
    const source = placed('gaussian', -200, 0, 0, { waist: 2 * mm })
    const sensor = placed(
      kind,
      200,
      6,
      0,
      kind === 'screen' ? { width: 10 * mm, height: 10 * mm } : { diameter: 10 * mm },
    )
    p.parts = [source, sensor]
    const t = trace(p),
      field = t.fields[sensor.id]
    assert.equal(t.readings[sensor.id].length, 0)
    assert.equal(t.segments[0].event, 'escaped')
    assert.ok(t.energy.detected > 0 && t.energy.detected < 0.2 * t.emitted)
    near(t.energy.detected, t.meters[sensor.id].power)
    near(t.energy.detected + t.energy.escaped, t.emitted)
    near(field.u, -0.006)
    if (kind === 'screen') {
      const g = detectorGrid([], sensor, field)
      near((g.data.reduce((a, b) => a + b) * g.width * g.height) / (g.rows * g.cols), t.energy.detected)
    } else {
      // Independent midpoint integration over the detector, not the beam center.
      const n = 600,
        r = field.radius! / mm
      let sum = 0
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const rho = (5 * (i + 0.5)) / n
          const d2 = rho * rho + 36 - 12 * rho * Math.cos(((j + 0.5) * 2 * Math.PI) / n)
          sum += (20 * rho * Math.exp((-2 * d2) / (r * r))) / (r * r * n * n)
        }
      near(sum, field.captured!, 3e-6)
    }
  }
  near(gaussianDisk(1, 1 + 1e-10, 0.1), gaussianDisk(1, 1 - 1e-10, 0.1), 1e-8)
})

test('a plane fold preserves Gaussian q and uniform plates transmit the predicted power', () => {
  const p = emptyProject()
  const waist = 0.4 * mm,
    wavelength = 532 * nm
  const source = placed('gaussian', -400, 0, 0, { waist, wavelength })
  const polarizer = placed('polarizer', -200, 0, 0, { axis: Math.PI / 3 })
  const mirror = placed('mirror', 0, 0, -45, { reflectivity: 0.84 })
  const filter = placed('filter', 0, 135, 90, { wavelength, peak: 0.8 })
  const sensor = placed('photodiode', 0, 300, 90, { diameter: 2 * mm })
  p.parts = [source, polarizer, mirror, filter, sensor]
  const t = trace(p)
  const r = waist * Math.sqrt(1 + ((wavelength * 0.7) / (Math.PI * waist ** 2)) ** 2)
  const capture = 1 - Math.exp(-2 * (mm / r) ** 2)
  near(t.fields[sensor.id].radius!, r)
  near(t.meters[sensor.id].power, t.emitted * 0.25 * 0.84 * 0.8 * capture)
  assert.ok(t.segments.every((s) => s.beamQ))
  assert.deepEqual(t.warnings, [])
  near(t.energy.detected + t.energy.absorbed + t.energy.escaped, t.emitted)
  p.parts.splice(1, 0, placed('quarter', -300, 0, 0, { axis: Math.PI / 4 }))
  for (const angle of [0, 0.5, 1, 1.5, 2]) {
    polarizer.params.axis = angle
    near(trace(p).meters[sensor.id].power, t.emitted * 0.5 * 0.84 * 0.8 * capture)
  }
  mirror.params.diameter = 2 * mm
  const clipped = trace(p)
  assert.equal(clipped.fields[sensor.id], undefined)
  assert.equal(clipped.meters[sensor.id], undefined)
  assert.ok(clipped.warnings.some((w) => w.includes('clearance')))
})
