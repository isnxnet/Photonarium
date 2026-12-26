import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, createPart, withParam } from '../src/lab/catalog'
import { experiment, guides, placed } from '../src/lab/experiments'
import { emptyProject } from '../src/lab/project'
import { compileSurface, geometryError, intersectPlane, radii } from '../src/physics/geometry'
import { abbe, indexAt } from '../src/physics/materials'
import {
  along,
  basis,
  deg,
  dist,
  dot,
  length,
  mm,
  nm,
  toLocal,
  toWorld,
  unit,
  X,
  type Vec,
} from '../src/physics/math'
import { criticalAngle, lensmaker, reflect, refract } from '../src/physics/optics'
import { trace } from '../src/physics/trace'

function near(a: number, b: number, tol = 1e-10) {
  assert.ok(Number.isFinite(a) && Math.abs(a - b) < tol, a + ' vs ' + b + ' with tolerance ' + tol)
}
test('orthogonal rotations round trip in 3D', () => {
  const axes = basis([1.32, 0.91, -0.882])
  const a: Vec = [-0.53, 0.42, 0.22]
  near(dist(toLocal(axes, toWorld(axes, a)), a), 0)
  near(dot(axes[1], axes[2]), 0)
})
test('reflection conserves norm, reverses normal and preserves tangential plane', () => {
  const n = unit([2, -3, -4])
  for (const angle of [0, 5, 30, 45, 87, 89.999]) {
    const d: Vec = [Math.cos(angle * deg), Math.sin(angle * deg), 0]
    const r = reflect(d, n)
    near(length(r), 1)
    near(dot(r, n), -dot(d, n))
    near(dist(reflect(r, n), d), 0)
    near(Math.acos(-reflect(d, X)[0]), angle * deg)
  }
})
test('Snell and Fresnel at normal, oblique, matched and grazing incidence', () => {
  for (const incidence of [0, 0.3, 0.63, 1.2, Math.PI / 2 - 1e-10]) {
    const r = refract([Math.cos(incidence), Math.sin(incidence), 0], X, 1, 1.5)
    near(1.5 * r.direction[1], Math.sin(incidence))
    near(r.R + r.T, 1)
    near(length(r.direction), 1)
    assert.ok(r.R >= 0 && r.T >= 0)
  }
  near(refract(X, X, 1, 1.5).R, 0.04)
  near(refract([0, 1, 0], X, 1, 1.5).R, 1)
  near(refract([0, 1, 0], X, 1, 1).R, 0)
  const a = Math.PI / 4
  near(refract([Math.cos(a), Math.sin(a), 0], X, 1, 1.5).R, 0.05023991101223594)
})
test('critical angle and total internal reflection', () => {
  const t = criticalAngle(1.5, 1)!
  near(t / deg, 41.81031489578, 1e-8)
  assert.equal(criticalAngle(1, 1.5), null)
  for (const e of [-1e-7, 1e-7]) {
    const d: Vec = [Math.cos(t + e), Math.sin(t + e), 0]
    const r = refract(d, X, 1.5, 1)
    assert.equal(r.tir, e > 0)
    if (r.tir) {
      near(r.T, 0)
      near(dist(r.direction, reflect(d, X)), 0)
    }
  }
  const tr = trace(experiment('tir'))
  assert.deepEqual(
    tr.segments.map((s) => s.event),
    ['refracted', 'TIR', 'refracted', 'detected'],
  )
  near(tr.segments[1].incidence, 45 * deg)
})
test('finite, nearly parallel and self-intersections', () => {
  const part = compileSurface(createPart('screen', [0, 0, 0]))
  near(part.intersect([-1, 0, 0], X)!.t, 1)
  assert.equal(part.intersect([-1, 0.13, 0], X), null)
  assert.equal(part.intersect([0, 0, 0], X), null)
  assert.equal(part.intersect([-1e-9, 0, 0], X), null)
  assert.equal(intersectPlane([-1, 0, 0], [1e-14, 1, 0], X), Infinity)
  assert.equal(part.intersect([-0.001, 0, 0], unit([1e-8, 1, 0])), null)
  const block = compileSurface(createPart('block', [0, 0, 0]))
  near(block.intersect([0, 0, 0], X)!.t, 0.03)
  near(block.intersect([-0.03, 0, 0], X)!.t, 0.06)
  assert.equal(block.intersect([0.03, 0, 0], X), null)
})
test('index and Abbe number match catalogue data', () => {
  near(indexAt('bk7', 587.56 * nm), 1.5168, 5e-6)
  near(indexAt('sf11', 587.56 * nm), 1.78472, 6e-6)
  near(indexAt('sf11', 486.13 * nm), 1.80651, 1e-5)
  near(abbe('bk7'), 64.17, 0.01)
  near(abbe('sf11'), 25.68, 0.01)
  near(indexAt('silica', 632.8 * nm), 1.45702, 1e-5)
  near(indexAt('water', 589 * nm), 1.333, 0.001)
  near(indexAt('acrylic', 589 * nm), 1.491, 0.001)
  assert.throws(() => indexAt('bad', 550 * nm))
})
test('real 3D out-of-plane reflection reaches elevated detector', () => {
  const p = emptyProject()
  const m = placed('mirror', 0)
  m.rotation[1] = 45 * deg
  const d = placed('screen', 0, 0, 0, {}, 330)
  d.rotation[1] = -90 * deg
  p.parts = [placed('laser', -200), m, d]
  const t = trace(p)
  near(t.readings[d.id][0].point[2], 0.33)
  near(t.segments[1].direction[2], 1)
  near(t.energy.detected, 0.005)
})
test('thin lens image distance and signed magnification', () => {
  for (const s of [0.22, 0.3, 0.5]) {
    const f = 0.14,
      image = 1 / (1 / f - 1 / s)
    const p = emptyProject()
    const d = placed('screen', image / mm)
    p.parts = [
      placed('diverging', -s / mm, 6, 0, { divergence: 0.03 }),
      placed('ideal', 0, 0, 0, { focal: f }),
      d,
    ]
    const hits = trace(p).readings[d.id]
    assert.equal(hits.length, 13)
    for (const h of hits) near(h.u / 0.006, -image / s)
  }
})
test('curved mirror focuses near-axis parallel light at R/2', () => {
  const p = emptyProject(),
    radius = 0.4
  p.parts = [
    placed('directional', -300, 0, 0, { diameter: 0.002, samples: 3 }),
    placed('concaveMirror', 0, 0, 0, { radius }),
  ]
  const s = trace(p).segments[1]
  near(along(s.start, s.direction, -s.start[1] / s.direction[1])[0], -radius / 2, 1e-6)
})
test('paraxial thick-lens power agrees with lensmaker and cylinder has a flat meridian', () => {
  for (const kind of ['convex', 'concave', 'planoConvex', 'planoConcave', 'meniscus', 'cylindrical']) {
    const p = emptyProject(),
      l = placed(kind, 0)
    p.parts = [placed('laser', -305, 0.1, 0, {}, 130.1), l]
    const s = trace(p).segments[2]
    const f = lensmaker(indexAt('bk7', 635 * nm), ...radii(l), l.params.thickness)
    near(-0.0001 / s.direction[1], f, 3e-6)
    if (kind === 'cylindrical') near(s.direction[2], 0)
  }
})
test('optical path through absorbing block and multiple reflections', () => {
  const p = emptyProject(),
    b = placed('block', 0),
    d = placed('screen', 300)
  b.material = 'custom'
  p.materials = [{ id: 'custom', name: 'Reference', index: 1.5, absorption: 3 }]
  p.parts = [placed('laser', -300), b, d]
  const t = trace(p)
  near(t.readings[d.id][0].opl, 0.54 + 0.06 * 1.5)
  near(t.energy.detected / t.emitted, 0.96 ** 2 * Math.exp(-3 * 0.06))
  p.settings.ghosts = true
  p.materials[0].absorption = 0
  const t2 = trace(p)
  near(t2.energy.detected / t2.emitted, 0.96 ** 2 / (1 - 0.04 ** 2), 1e-7)
  assert.equal(t2.energy.omitted, 0)
})
test('primary prism deviation and screen distribution follow two-interface solution', () => {
  const p = experiment(),
    t = trace(p),
    hits = t.readings[p.analysis.detector]
  assert.equal(hits.length, 161)
  for (const hit of hits) {
    const n = indexAt('sf11', hit.wavelength)
    const e = Math.asin(n * Math.sin(60 * deg - Math.asin(Math.sin(58 * deg) / n)))
    near(Math.atan2(hit.direction[1], hit.direction[0]), e - 35 * deg)
  }
  assert.ok(hits[0].u - hits.at(-1)!.u > 0.14)
})
test('power budget closed for every guide, including depth and branch limits', () => {
  for (const guide of guides)
    for (const limit of [false, true]) {
      const p = experiment(guide.id)
      if (limit) Object.assign(p.settings, { ghosts: true, depth: 3, maxRays: 71, branches: 1 })
      const t = trace(p)
      near(
        Object.values(t.energy).reduce((a, b) => a + b, 0),
        t.emitted,
        1e-12,
      )
      assert.ok(t.segments.length <= p.settings.maxRays)
      if (!limit && p.analysis.detector) assert.ok(t.energy.detected + t.energy.reference > 0, guide.id)
    }
})
test('invalid shapes and source controls', () => {
  for (const kind in catalog) assert.equal(geometryError(createPart(kind)), null)
  const l = createPart('convex')
  assert.ok(geometryError(withParam(l, 'radius', 2 * mm)))
  assert.ok(geometryError(withParam(l, 'thickness', 1 * mm)))
  const grating = withParam(createPart('grating'), 'slits', 80)
  assert.ok(geometryError(withParam(grating, 'spacing', 2 * mm)))
  assert.equal(geometryError(withParam(grating, 'spacing', mm)), null)
  assert.equal(withParam(l, 'diameter', NaN), l)
  assert.throws(() => createPart('no-such-lens'))
})
