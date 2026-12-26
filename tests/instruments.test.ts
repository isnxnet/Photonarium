import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doublet, reticle } from '../src/lab/catalog'
import { experiment, placed } from '../src/lab/experiments'
import { parse, serialize } from '../src/lab/files'
import { emptyProject } from '../src/lab/project'
import { deg, mm } from '../src/physics/math'
import { statistics } from '../src/physics/measure'
import { trace } from '../src/physics/trace'

function near(a: number, b: number, t = 1e-10) {
  assert.ok(Math.abs(a - b) < t, a + ' vs ' + b)
}
test('both afocal telescopes have predicted signed angular magnification and zero output spread', () => {
  for (const kind of ['kepler', 'galileo']) {
    const p = experiment(kind),
      [source, a, b] = p.parts,
      t = trace(p)
    const stats = statistics(t.readings[p.analysis.detector])
    near(Math.tan(stats.angle) / Math.tan(source.rotation[2]), -a.params.focal / b.params.focal)
    near(stats.angularSpread, 0)
    b.position[0] += 20 * mm
    assert.ok(statistics(trace(p).readings[p.analysis.detector]).angularSpread > 0.1 * deg)
  }
})
test('a collimator and a 3× beam expander preserve parallelism', () => {
  for (const id of ['expander', 'collimation']) {
    const p = experiment(id)
    for (const pos of [0.25, 0.31, 0.42]) {
      p.parts.at(-1)!.position[0] = pos
      const stats = statistics(trace(p).readings[p.analysis.detector])
      near(stats.angularSpread, 0)
      near(stats.span, id === 'expander' ? 66 * mm : 2 * 0.235 * Math.tan(7 * deg))
    }
  }
})
test('two conjugate stages give the product of image magnifications', () => {
  const p = experiment('microscope')
  const m1 = -80 / (99 - 80),
    m2 = -70 / (130 - 70)
  for (const y of [-4, -1, 1, 4]) {
    p.parts[0].position[1] = y * mm
    const stats = statistics(trace(p).readings[p.analysis.detector])
    near(stats.u / (y * mm), m1 * m2)
    near(stats.width, 0)
  }
})
test('all camera target intercepts give an inverted, half-size image in both coordinates', () => {
  const p = experiment('camera'),
    t = trace(p)
  const points = reticle(p.parts[0].params.size)
  const hits = t.readings[p.analysis.detector]
  assert.equal(hits.length, t.rays)
  for (const h of hits) {
    const index = Math.floor(t.segments[h.segment].sample / p.parts[0].params.samples)
    near(h.u, -points[index][1] / 2)
    near(h.v, -points[index][2] / 2)
  }
  p.parts.at(-1)!.position[0] += 0.02
  const defocused = trace(p).readings[p.analysis.detector]
  assert.ok(Math.abs(defocused[0].v - defocused[1].v) > 1e-5)
})
test('air-spaced doublet is an editable group with four physical refractions', () => {
  const p = emptyProject()
  const pair = doublet([0, 0, 0.13])
  p.parts = [placed('laser', -250, 10), ...pair, placed('screen', 350)]
  const q = parse(serialize(p))
  assert.ok(q.parts[1].group)
  assert.equal(q.parts[1].group, q.parts[2].group)
  const t = trace(q)
  assert.deepEqual(
    t.segments.map((s) => s.event),
    ['refracted', 'refracted', 'refracted', 'refracted', 'detected'],
  )
  assert.deepEqual(t.warnings, [])
})
test('uniform disk second moment matches diameter and line spectrometer separates wavelengths', () => {
  const p = experiment('profiling')
  const stats = statistics(trace(p).readings[p.analysis.detector])
  near(stats.width, p.parts[0].params.diameter, 0.0002)
  const q = experiment('spectrometer'),
    hits = trace(q).readings[q.analysis.detector]
  assert.equal(hits.length, 3)
  assert.ok(hits[0].u > hits[1].u && hits[1].u > hits[2].u)
})

test('two non-horizontal tilted mirrors lift a beam 180 mm over a 940 mm optical path', () => {
  const p = experiment('steering'),
    t = trace(p)
  assert.deepEqual(
    t.segments.map((s) => s.event),
    ['reflected', 'reflected', 'detected'],
  )
  const middle = t.segments[1],
    h = t.readings[p.analysis.detector][0]
  near(middle.direction[0], 0)
  near(middle.direction[1], 0.8)
  near(middle.direction[2], 0.6)
  near(middle.end[2] - middle.start[2], 0.18)
  near(h.opl, 0.94)
  near(h.v, 0)
  near(h.direction[0], 1)
  for (const s of t.segments.slice(0, 2)) near(s.incidence / deg, 45)
  p.parts[1].rotation[1] += deg
  const moved = trace(p)
  assert.ok(Math.abs(moved.readings[p.analysis.detector][0].v) > mm)
})
