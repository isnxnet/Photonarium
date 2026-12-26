import assert from 'node:assert/strict'
import { test } from 'node:test'
import { experiment, guides, placed } from '../src/lab/experiments'
import { parse, serialize } from '../src/lab/files'
import { measurement, qualityPlot } from '../src/lab/measurement'
import { sampleCount, suggested, sweepError, sweepRow } from '../src/lab/sweep'
import { mm, nm } from '../src/physics/math'
import { focus } from '../src/physics/measure'
import { circularMTF, longitudinal, paraxialIntercept, pupilTransfer } from '../src/physics/quality'
import { trace } from '../src/physics/trace'

function near(a: number, b: number, tol = 1e-10) {
  assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b)
}
test('circular pupil OTF matches independent numerical pupil overlap integral', () => {
  near(circularMTF(0), 1)
  near(circularMTF(0.5), 2 / 3 - Math.sqrt(3) / (2 * Math.PI))
  near(circularMTF(1), 0)
  near(circularMTF(1.2), 0)
  // Integrate the shared vertical chords in the right half of the overlap.
  for (const u of [0.01, 0.1, 0.3, 0.405, 0.5, 0.73, 0.9, 0.9999]) {
    let sum = 0
    const count = 80000
    for (let i = 0; i < count; i++) {
      const x = u + ((i + 0.5) / count) * (1 - u)
      sum += Math.sqrt(1 - x * x)
    }
    near(circularMTF(u), (4 * sum * (1 - u)) / (Math.PI * count), 2e-8)
    near(circularMTF(u), circularMTF(-u))
  }
})
test('MTF50, cutoff and Airy radius scale with pupil size, sensor crop excluded', () => {
  const p = experiment('airy')
  const evaluate = () => pupilTransfer(trace(p).fields[p.analysis.detector])!
  const a = evaluate()
  near(a.half / a.cutoff, 0.4039727533)
  near(a.cutoff, 45e-6 / (532 * nm * 0.46))
  near(a.cutoff * a.firstNull, 1.2196698912665045)
  p.parts[1].params.aperture *= 2
  p.parts[2].params.width *= 0.5
  const b = evaluate()
  near(b.cutoff, 2 * a.cutoff)
  near(b.firstNull, a.firstNull / 2)
  p.parts[1].params.aperture = 1 * mm
  assert.equal(evaluate(), null)
  p.parts[1].params.aperture = 45e-6
  p.analysis.chart = 'mtf'
  const m = measurement(parse(serialize(p)), trace(p))
  assert.equal(m.chart, 'mtf')
  assert.equal(qualityPlot(m, 'mtf')!.rows.length, 241)
})
test('ray-derived spherical aberration matches exact mirror intercept for all pupil radii', () => {
  const p = experiment('mirror-focus')
  const q = longitudinal(trace(p))!,
    R = p.parts[1].params.radius
  near(q.paraxial, -R / 2)
  assert.ok(q.points.length >= 8)
  for (const point of q.points) {
    const theta = Math.asin(point.pupil / R)
    // x is measured from the vertex in the incident direction.
    near(point.intercept, -R + R / (2 * Math.cos(theta)), 1e-12)
    near(point.intercept - point.delta, q.paraxial)
  }
})
test('thin lenses have zero longitudinal shift and a small pupil approaches the thick lens reference', () => {
  const p = experiment('focus')
  const q = longitudinal(trace(p))!
  assert.ok(q.points.at(-1)!.delta < -7 * mm)
  p.parts[0].params.diameter = 2 * mm
  const a = longitudinal(trace(p))!
  assert.ok(Math.abs(a.points.at(-1)!.delta) < 6e-6)
  p.parts[1] = placed('ideal', -50)
  const b = longitudinal(trace(p))!
  for (const point of b.points) near(point.delta, 0)
  p.parts[1].position[1] = 0.001
  assert.equal(longitudinal(trace(p)), null)
})
test('bench sweeps recover the TIR transition, mirror law, image plane and chromatic ordering', () => {
  function run(id: string) {
    const p = experiment(id),
      s = suggested(p)!
    return Array.from({ length: sampleCount(s) }, (_, i) => sweepRow(p, s, i))
  }
  const tir = run('tir')
  near(tir.find((r) => r.y! > 0)!.x, Math.SQRT2, 0.002)
  for (const row of run('reflection')) near(row.y!, row.theory!)
  const camera = run('camera')
  near(camera.find((r) => r.y === 0)!.x, 280)
  const color = run('color-focus')
  assert.ok(color[0].y! + 8 < color.at(-1)!.y!)
  assert.ok(color.every((r) => r.y! < r.theory!))
})
test('every suggested sweep has complete readings and its guide has a supported view', () => {
  for (const g of guides) {
    const p = experiment(g.id),
      t = trace(p),
      m = measurement(p, t),
      s = suggested(p)!
    assert.equal(m.chart, p.analysis.chart, g.id)
    assert.equal(sweepError(p, s), null, g.id)
    const rows = Array.from({ length: sampleCount(s) }, (_, i) => sweepRow(p, s, i))
    assert.ok(rows.length > 1, g.id)
    const readings = rows.map((r) => {
      assert.equal(r.reason, undefined, g.id + ' at ' + r.x)
      assert.ok(r.y !== null && Number.isFinite(r.y), g.id + ' at ' + r.x)
      return r.y
    })
    if (g.id === 'retardance') {
      // A quarter-wave plate at 45° produces a circular state. An ideal
      // analyzer must transmit half the input power at every orientation.
      for (const mw of readings) near(mw, p.parts[0].params.power * 500)
    } else assert.ok(Math.max(...readings) - Math.min(...readings) > 1e-8, g.id)
    assert.ok(
      rows.every((r) => r.theory === undefined || Number.isFinite(r.theory)),
      g.id,
    )
    assert.deepEqual(t.warnings, [], g.id)
  }
})

test('crown and flint train corrects blue and red in the paraxial limit while finite-aperture errors remain', () => {
  const p = experiment('achromat')
  const [source, crown, flint] = p.parts
  const axial = (w: number, diameter: number) => {
    source.params.wavelength = w * nm
    source.params.diameter = diameter * mm
    const t = trace(p),
      q = longitudinal(t)!,
      actual = focus(t, q.optic)!
    assert.equal(q.points.length, source.params.samples)
    assert.ok(q.points.at(-1)!.pupil > 0.49 * diameter * mm)
    return { x: actual.x, paraxial: q.paraxial }
  }
  const blue = axial(486.13, 2),
    red = axial(656.27, 2),
    green = axial(587.56, 2)
  near(blue.paraxial, red.paraxial, 1e-7)
  near(blue.x, red.x, 0.5e-6)
  assert.ok(green.paraxial + 0.1 * mm < red.paraxial)
  assert.ok(Math.abs(green.x - green.paraxial) < 21e-6)
  const wide = axial(587.56, 24)
  assert.ok(wide.x < wide.paraxial - 2 * mm)
  p.parts = [source, flint, crown, p.parts.at(-1)!]
  near(axial(486.13, 2).paraxial, blue.paraxial)
  flint.enabled = false
  const a = axial(486.13, 2),
    b = axial(656.27, 2)
  near(a.paraxial, paraxialIntercept(crown, 486.13 * nm), 1e-14)
  assert.ok(b.paraxial - a.paraxial > 1.7 * mm)
  flint.enabled = true
  flint.position[1] += 0.005 * mm
  assert.equal(longitudinal(trace(p)), null)
})
