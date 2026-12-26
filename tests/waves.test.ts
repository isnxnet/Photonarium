import assert from 'node:assert/strict'
import { test } from 'node:test'
import { experiment, placed } from '../src/lab/experiments'
import { emptyProject } from '../src/lab/project'
import { basis, deg, nm, um, X, Y } from '../src/physics/math'
import { axis, filterTransmission, linear, plate } from '../src/physics/polarization'
import { trace } from '../src/physics/trace'
import { airy, besselJ1, fresnelCS, fresnelSlit, gaussian, slitIntensity } from '../src/physics/waves'

function near(a: number, b: number, epsilon = 1e-10) {
  assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b)
}
test('single-slit minima and finite grating orders', () => {
  const width = 14 * um,
    wave = 532 * nm
  for (const order of [1, 2, -1, -2]) near(slitIntensity((order * wave) / width, wave, width), 0)
  near(slitIntensity(0, wave, width), 1)
  for (const n of [2, 3, 13, 40]) {
    near(slitIntensity(wave / 80e-6, wave, width, 80e-6, n), slitIntensity(wave / 80e-6, wave, width))
    near(slitIntensity(wave / (n * 80e-6), wave, width, 80e-6, n), 0)
  }
})
test('measured double-slit spacing follows small-angle prediction', () => {
  const p = experiment('young'),
    t = trace(p),
    f = t.fields[p.analysis.detector]
  assert.equal(f.model, 'Fraunhofer')
  const peaks: number[] = []
  const d = f.profile
  for (let i = Math.floor(d.length / 2); i < d.length - 1; i++) {
    if (d[i] > d[i - 1] && d[i] > d[i + 1]) peaks.push((i / (d.length - 1) - 0.5) * f.width)
  }
  near(peaks[1] - peaks[0], (f.wavelength * f.distance) / f.period, 0.00008)
  near(t.energy.detected, 0)
  near(t.energy.reference, 0.005)
  p.parts[1].position[1] = 0.01
  const moved = trace(p)
  assert.equal(moved.fields[p.analysis.detector], undefined)
  assert.equal(moved.energy.absorbed, 0.005)
})
test('Airy first zero and Bessel values on either side of the series cutoff', () => {
  near(airy(0, 532 * nm, 40 * um), 1)
  near(airy((1.2196698912665045 * 532 * nm) / (40 * um), 532 * nm, 40 * um), 0)
  near(besselJ1(1), 0.4400505857449335)
  near(besselJ1(10), 0.04347274616886141)
  near(besselJ1(20), 0.06683312417585005)
  near(besselJ1(-50), 0.09751182812517514)
})
test('Fresnel integrals, odd symmetry and wide-opening limit', () => {
  for (const [x, c, s] of [
    [1, 0.7798934004, 0.4382591474],
    [3, 0.6057207893, 0.496312999],
    [6, 0.4995314679, 0.4469607612],
  ]) {
    const [a, b] = fresnelCS(x),
      [u, v] = fresnelCS(-x)
    near(a, c, 3e-6)
    near(b, s, 3e-6)
    near(a, -u)
    near(b, -v)
  }
  near(fresnelSlit(0, 0.4, 500 * nm, 0.1), 1, 0.01)
})
test('Gaussian waist, Rayleigh length, divergence and detector profile', () => {
  const w0 = 60e-6,
    w = 532e-9
  near(gaussian(w0, 0, w).radius, w0)
  near(gaussian(w0, (Math.PI * w0 * w0) / w, w).radius, w0 * Math.SQRT2)
  near(gaussian(w0, 1000, w).radius / 1000, w / (Math.PI * w0), 1e-10)
  const p = experiment('gaussian'),
    f = trace(p).fields[p.analysis.detector]
  const i = Math.round((f.radius! / f.width + 0.5) * (f.resolution - 1))
  near(f.profile[i], Math.exp(-2), 0.004)
})
test('Malus with real source, analyzer and meter for every integer degree', () => {
  const p = experiment('malus')
  for (let a = 0; a <= 180; a++) {
    p.parts[1].params.axis = a * deg
    const t = trace(p)
    near(t.energy.detected / t.emitted, Math.cos(a * deg) ** 2)
    near(t.energy.detected + t.energy.absorbed, t.emitted)
  }
})
test('quarter-wave at 45 degrees and unpolarized transmission', () => {
  const p = experiment('retardance')
  for (const a of [0, 22, 45, 90, 123, 180]) {
    p.parts[2].params.axis = a * deg
    const t = trace(p)
    near(t.energy.detected / t.emitted, 0.5)
  }
  const input = linear(Y)
  const half = plate(input, X, axis(basis([0, 0, 0]), Math.PI / 4), Math.PI)
  near(plate(half.state, X, Y, null).transmission, 0)
  near(plate(null, X, Y, null).transmission, 0.5)
})
test('bandpass at half-maximum and absorptive power budget', () => {
  near(filterTransmission(550 * nm, 530 * nm, 40 * nm), 0.5)
  const p = emptyProject()
  p.parts = [placed('white', -200), placed('filter', 0), placed('screen', 250)]
  const t = trace(p)
  near(t.energy.absorbed + t.energy.detected + t.energy.limited, t.emitted, 1e-13)
  p.settings.minPower = 0
  const full = trace(p)
  near(full.energy.absorbed + full.energy.detected, full.emitted, 1e-13)
  assert.ok(t.energy.detected < t.emitted * 0.45)
})

test('coherent Michelson ports oscillate with half-wavelength mirror travel and conserve power', () => {
  const p = experiment('michelson')
  for (const split of [0.2, 0.5, 0.7])
    for (let j = 0; j <= 32; j++) {
      const d = (j * 632.8 * nm) / 32
      p.parts[1].params.reflectivity = split
      p.parts[2].params.travel = d
      const t = trace(p),
        pair = t.interference[0]
      near(pair.difference, 2 * d, 1e-14)
      near(
        t.energy.detected / t.emitted,
        4 * split * (1 - split) * Math.cos((2 * Math.PI * j) / 32) ** 2,
        5e-9,
      )
      near(t.energy.detected + t.energy.escaped + t.energy.limited, t.emitted, 1e-12)
    }
})
test('unequal arms, blocking, misalignment and incoherent limit', () => {
  const p = experiment('michelson')
  p.parts[2].params.reflectivity = 0.25
  let t = trace(p)
  near(t.interference[0].visibility, 0.8, 1e-12)
  near(t.energy.detected / t.emitted, (1 + 0.5) ** 2 / 4, 1e-12)
  p.parts[2].params.reflectivity = 0
  t = trace(p)
  near(t.energy.detected / t.emitted, 0.25, 1e-12)
  assert.equal(t.interference.length, 0)
  p.parts[2].params.reflectivity = 1
  p.parts[2].rotation[2] = 0.002
  t = trace(p)
  assert.equal(t.interference.length, 0)
  assert.match(t.warnings.join(' '), /misaligned/)
  near(t.energy.detected / t.emitted, 0.5)
  p.settings.coherent = false
  p.parts[2].rotation[2] = 0
  near(trace(p).energy.detected / 0.005, 0.5)
})
