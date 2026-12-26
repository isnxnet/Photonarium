import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, createPart } from '../src/lab/catalog'
import { experiment, placed } from '../src/lab/experiments'
import { emissionCount, emit } from '../src/physics/emission'
import { compileSurface } from '../src/physics/geometry'
import { along, basis, seeded, unit, type Vec } from '../src/physics/math'
import { surfaceQuery } from '../src/physics/spatial'
import { trace } from '../src/physics/trace'

test('bounding hierarchy and exhaustive intersection select identical surfaces for randomized 3D scenes', () => {
  const rand = seeded(8427),
    randomVec = (scale: number): Vec => [
      (rand() - 0.5) * scale,
      (rand() - 0.5) * scale,
      (rand() - 0.5) * scale,
    ]
  let hits = 0,
    interior = 0
  for (let pass = 0; pass < 4; pass++) {
    const surfaces = Object.values(catalog)
      .filter((c) => c.model !== 'source')
      .map((spec) => {
        const c = createPart(spec.kind, randomVec(0.9))
        c.rotation = randomVec(6)
        return compileSurface(c)
      })
    const fast = surfaceQuery(surfaces, true),
      slow = surfaceQuery(surfaces, false)
    for (let i = 0; i < 1500; i++) {
      const obj = surfaces[i % surfaces.length]
      const d: Vec = i % 3 === 0 ? basis(obj.part.rotation)[0] : i % 5 === 0 ? [0, 1, 0] : unit(randomVec(2))
      const o =
        i % 4 === 0 ? obj.part.position : i % 3 === 0 ? along(obj.part.position, d, -0.4) : randomVec(1)
      const cutoff = i % 7 === 0 ? 0.1 : 1.5
      const a = slow.nearest(o, d, cutoff),
        b = fast.nearest(o, d, cutoff)
      if (a) hits++
      if (slow.mediumAt(o)) interior++
      assert.equal(a?.surface.part, b?.surface.part)
      assert.deepEqual(a?.hit, b?.hit)
      assert.equal(fast.mediumAt(o), slow.mediumAt(o))
    }
  }
  assert.ok(hits > 2000 && interior > 100)
})
test('equal-distance surfaces, finite cutoff and zero direction components keep original tie order', () => {
  const parts = Array.from({ length: 15 }, (_, i) => placed('screen', 0, i % 2 ? 10 : 0))
  const query = surfaceQuery(parts.map(compileSurface))
  const origin: Vec = [-0.25, 0, 0.13]
  assert.equal(query.nearest(origin, [1, 0, 0], 1)?.surface.part, parts[0])
  assert.equal(query.nearest(origin, [1, 0, 0], 0.25), null)
  assert.equal(query.nearest(origin, [0, 0, 1], 1), null)
})
test('a full ray budget skips unlaunched sources but preserves their power and sample counts', () => {
  const p = experiment('focus')
  for (const spec of Object.values(catalog).filter((c) => c.model === 'source')) {
    const part = createPart(spec.kind)
    p.parts.push(part)
    for (const density of [0.05, 0.4, 1, 4])
      assert.equal(emissionCount(part, density), emit(part, density).length)
  }
  p.settings.maxRays = 3
  const t = trace(p)
  assert.equal(t.segments.length, 3)
  assert.equal(
    t.rays,
    p.parts.filter((c) => catalog[c.kind].model === 'source').reduce((a, c) => a + emit(c).length, 0),
  )
  assert.ok(t.energy.limited > 0.04)
  assert.ok(Math.abs(Object.values(t.energy).reduce((a, b) => a + b) - t.emitted) < 1e-12)
})
