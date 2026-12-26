import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, createPart, doublet } from '../src/lab/catalog'
import { experiment, guides } from '../src/lab/experiments'
import { parse, serialize } from '../src/lab/files'
import { emptyProject } from '../src/lab/project'
import { sampleCount, suggested, sweepError, sweepRow, trialProject } from '../src/lab/sweep'
import { duplicateParts, placeAssembly, rigidMove, selection } from '../src/lab/transforms'
import { basis, deg, dist, euler, scale, sub } from '../src/physics/math'
import { detectorGrid } from '../src/physics/measure'
import { actualParts, meter, realismDefaults } from '../src/physics/realism'
import { trace } from '../src/physics/trace'

test('all experiments restore exactly including references, settings and camera views', () => {
  for (const g of guides) {
    const p = experiment(g.id)
    const sweep = suggested(p)
    if (sweep) p.analysis.sweep = sweep
    p.parts[0].group = 'group 1'
    p.bookmarks.push({ view: 'orthographic', eye: [0, 0, 2], target: [0, 0, 0], scale: 1 })
    const original = serialize(p),
      q = parse(original)
    assert.deepEqual(JSON.parse(serialize(q)), JSON.parse(original))
    const a = trace(p),
      b = trace(q)
    assert.deepEqual(b.energy, a.energy)
    assert.deepEqual(b.readings, a.readings)
    assert.deepEqual(b.fields, a.fields)
  }
})
test('all registered components and custom materials can round-trip through files', () => {
  const p = emptyProject()
  p.parts = Object.keys(catalog).map((k) => createPart(k))
  p.materials.push({ id: 'custom', name: 'My polymer', index: 1.42, absorption: 42 })
  p.parts.find((c) => c.kind === 'block')!.material = 'custom'
  assert.deepEqual(parse(serialize(p)), p)
})
test('corrupt files, oversized requests and unsafe component ids are rejected', () => {
  const p = experiment()
  for (const bad of [
    '{',
    'null',
    '{}',
    '[]',
    JSON.stringify({ ...p, version: 2 }),
    JSON.stringify({ ...p, parts: [...p.parts, ...p.parts] }),
    JSON.stringify({ ...p, settings: { maxRays: 1000000 } }),
    JSON.stringify({ ...p, parts: [{ ...p.parts[0], kind: 'toString' }] }),
    JSON.stringify({ ...p, parts: [{ ...p.parts[0], id: '__proto__' }] }),
    JSON.stringify({ ...p, realism: { seed: 'hello' } }),
  ])
    assert.throws(() => parse(bad))
  const q = experiment('focus')
  q.parts[1].params.radius = 0.0001
  assert.throws(() => parse(serialize(q)))
})
test('read older v1 setup without added settings', () => {
  const p = experiment('reflection')
  delete p.parts[0].params.polarization
  const q = parse(JSON.stringify({ ...p, realism: undefined, settings: undefined }))
  assert.deepEqual(q.realism, realismDefaults)
  assert.equal(q.parts[0].params.polarization, 0)
})
test('group selection, translation and rotation preserve distances', () => {
  const p = experiment()
  const [a, b] = p.parts
  a.group = b.group = 'pair'
  const ids = selection(p.parts, [], a.id)
  assert.equal(ids.length, 2)
  const q = rigidMove(p, ids, [0.02, 0.03, 0.12], [10 * deg, -5 * deg, 20 * deg])
  assert.ok(Math.abs(dist(q.parts[0].position, q.parts[1].position) - dist(a.position, b.position)) < 1e-12)
  assert.deepEqual(q.parts[2], p.parts[2])
  assert.equal(selection(q.parts, ids, a.id, true).length, 0)
})
test('saved seed fixes mechanical errors and detector samples, not optical flux', () => {
  const p = experiment()
  p.realism.enabled = true
  const q = parse(serialize(p))
  assert.deepEqual(actualParts(p.parts, p.realism), actualParts(q.parts, q.realism))
  const one = trace(p),
    again = trace(q)
  assert.deepEqual(one.meters, again.meters)
  assert.deepEqual(one.energy, again.energy)
  assert.notDeepEqual(one.actual, p.parts)
  q.realism.noise = 2e-4
  const noisy = trace(q)
  assert.deepEqual(noisy.energy, again.energy)
  assert.deepEqual(noisy.segments, again.segments)
  assert.notDeepEqual(noisy.meters, again.meters)
  q.realism.seed++
  assert.notDeepEqual(trace(q).actual, one.actual)
  assert.deepEqual(trace(p).meters, one.meters)
})
test('saturation and ADC quantization, sensor offset and mirror extra loss', () => {
  const s = { ...realismDefaults, enabled: true, noise: 0, background: 0, bits: 3, saturation: 0.007 }
  assert.deepEqual(meter(0.008, 'A', s), { power: 0.007, saturated: true })
  assert.equal(meter(0.0011, 'A', s).power, 0.001)
  s.background = 0.002
  assert.equal(meter(0.0011, 'A', s).power, 0.003)
  const p = experiment('reflection')
  p.realism = { ...s, position: 0, tilt: 0, mirrorLoss: 0.15 }
  const t = trace(p)
  assert.ok(Math.abs(t.energy.detected - 0.005 * 0.85) < 1e-12)
  assert.ok(Math.abs(t.energy.absorbed - 0.005 * 0.15) < 1e-12)
})
test('detector heatmap integrates to received power', () => {
  const p = experiment(),
    t = trace(p)
  const g = detectorGrid(t.readings[p.analysis.detector], p.parts.at(-1)!)
  const sum = (g.data.reduce((a, b) => a + b) * g.width * g.height) / (g.cols * g.rows)
  assert.ok(Math.abs(sum - t.energy.detected) < 1e-12)
})
test('sweep intervals, analytic overlays, no mutation and invalid interval handling', () => {
  for (const id of [
    'malus',
    'gaussian',
    'young',
    'slit',
    'airy',
    'imaging',
    'focus',
    'grating',
    'mirror-focus',
    'dispersion',
  ]) {
    const p = experiment(id),
      s = suggested(p)!
    assert.equal(sweepError(p, s), null)
    const before = serialize(p)
    const rows = Array.from({ length: sampleCount(s) }, (_, i) => sweepRow(p, s, i))
    assert.ok(
      rows.some((r) => r.y !== null),
      id,
    )
    const theory = rows.filter((r) => r.theory !== undefined)
    if (id === 'malus' || id === 'imaging')
      for (const row of theory) assert.ok(Math.abs(row.y! - row.theory!) < 1e-9)
    if (id === 'young' || id === 'slit' || id === 'gaussian' || id === 'grating' || id === 'airy') {
      assert.ok(theory.length > 0)
      for (const row of theory)
        assert.ok(Math.abs(row.y! / row.theory! - 1) < 0.03, id + ' ' + row.y + ' ' + row.theory)
    }
    assert.equal(before, serialize(p))
    assert.ok(sweepError(p, { ...s, step: 0 }))
    assert.ok(sweepError(p, { ...s, step: 1e-8 }))
    assert.equal(sweepRow(p, { ...s, start: s.end, end: s.start }, 0).x, s.end)
  }
})

test('a guide reset under the same seed reproduces the same physical deviations', () => {
  const a = experiment('steering'),
    b = experiment('steering')
  a.realism.enabled = b.realism.enabled = true
  assert.deepEqual(trace(a).actual, trace(b).actual)
  assert.deepEqual(trace(a).meters, trace(b).meters)
})

test('a stored sweep trial reproduces the exact mechanical and electronic readouts on the bench', () => {
  const p = experiment('photodiode')
  p.realism = { ...p.realism, enabled: true, noise: 0.00012 }
  const s = { ...suggested(p)!, metric: 'indicated' }
  const first = serialize(p)
  for (const i of [1, 22, 45, 60]) {
    const { y } = sweepRow(p, s, i)
    const trial = trialProject(p, s, i)!
    const restored = parse(serialize(trial))
    assert.equal(restored.analysis.trial, i)
    assert.equal(trace(restored).meters[s.detector].power * 1000, y)
  }
  assert.equal(serialize(p), first)
})
test('constant-index sweep trials become portable local materials', () => {
  const p = experiment('tir'),
    s = suggested(p)!
  const t = trialProject(p, s, 55)!
  assert.equal(parse(serialize(t)).materials.at(-1)!.index, 1.41)
  assert.equal(p.materials.length, 0)
})

test('a raised doublet follows a tilted axis and keeps its spacing at board edges', () => {
  const p = emptyProject()
  for (const pitch of [-90, -45, 0, 54, 90]) {
    const pair = placeAssembly(p, doublet([0.599, -0.374, 0.005], [0.5, pitch * deg, 1.5]))
    const [a, b] = pair
    assert.ok(dist(sub(b.position, a.position), scale(basis(a.rotation)[0], 0.028)) < 1e-13)
    const before = basis(a.rotation),
      after = basis(euler(before))
    for (let i = 0; i < 3; i++) assert.ok(dist(before[i], after[i]) < 1e-12)
    p.parts = pair
    assert.doesNotThrow(() => parse(serialize(p)))
  }
})
test('duplicating selections across the center preserves separate groups and relative positions', () => {
  const p = emptyProject()
  p.parts = [...doublet([-0.1, 0, 0.13], [0, 0, 0.91]), ...doublet([0.12, 0, 0.13], [0, 0, -0.34])]
  const cloned = duplicateParts(
    p,
    p.parts.map((c) => c.id),
  )
  assert.equal(new Set(cloned.map((c) => c.group)).size, 2)
  const delta = sub(cloned[0].position, p.parts[0].position)
  for (let i = 0; i < cloned.length; i++) {
    assert.notEqual(cloned[i].group, p.parts[i].group)
    assert.ok(dist(sub(cloned[i].position, p.parts[i].position), delta) < 1e-12)
  }
  const all = [...p.parts, ...cloned]
  assert.equal(selection(all, [], cloned[0].id).length, 2)
  assert.doesNotThrow(() => parse(serialize({ ...p, parts: all })))
})

test('scanning a narrow detector across double-slit fringes includes the off-axis tails at its center', () => {
  const p = experiment('young')
  const [source, mask, screen] = p.parts
  screen.params.width = 0.006
  const s = {
    component: screen.id,
    key: 'pos1',
    start: -15,
    end: 15,
    step: 0.5,
    metric: 'sensor',
    detector: screen.id,
  }
  const L = screen.position[0] - mask.position[0]
  let misses = 0
  for (let i = 0; i < sampleCount(s); i++) {
    const row = sweepRow(p, s, i),
      u = row.x / 1000
    const factor = (Math.PI * u) / (source.params.wavelength * Math.hypot(L, u))
    const a = factor * mask.params.slitWidth,
      b = factor * mask.params.spacing
    const expected = u === 0 ? 1 : ((Math.sin(a) / a) * Math.cos(b)) ** 2
    assert.ok(row.y !== null && Math.abs(row.y - expected) < 1e-12)
    const t = trace(trialProject(p, s, i)!)
    if (!t.readings[screen.id].length) misses++
    assert.equal(t.fields[screen.id].profile[(t.fields[screen.id].resolution - 1) / 2], row.y)
    assert.equal(t.meters[screen.id], undefined)
    assert.equal(t.energy.reference, t.emitted)
    assert.equal(t.energy.escaped, 0)
    assert.equal(sweepRow(p, { ...s, metric: 'power' }, i).y, null)
  }
  assert.ok(misses > 30)
})
