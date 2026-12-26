import assert from 'node:assert/strict'
import { test } from 'node:test'
import { experiment, placed } from '../src/lab/experiments'
import { parse, serialize } from '../src/lab/files'
import { placeAtFocus } from '../src/lab/focusPlane'
import { emptyProject } from '../src/lab/project'
import { suggested, sweepRow } from '../src/lab/sweep'
import { rigidMove } from '../src/lab/transforms'
import { along, basis, deg, dist, mm, type Vec } from '../src/physics/math'
import { focus, statistics } from '../src/physics/measure'
import { trace } from '../src/physics/trace'

function near(a: number, b: number, tolerance = 1e-10) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b)
}

test('placing a detector on a tilted, spherical-lens focal plane minimizes the measured RMS spot', () => {
  const base = experiment('focus')
  const p = rigidMove(
    base,
    base.parts.map((c) => c.id),
    [0, 0, 0.13],
    [0.2, -0.27, 0.33],
  )
  const c = p.parts[1]
  const actual = trace(p)
  const predicted = focus(actual, c)!
  assert.equal(predicted.sense, 'real')
  near(predicted.x, focus(trace(base), base.parts[1])!.x)
  const before = serialize(p)
  const next = placeAtFocus(p, actual, c)
  assert.ok('project' in next)
  assert.equal(serialize(p), before)
  const saved = parse(serialize(next.project))
  const det = saved.parts.at(-1)!
  const direction = basis(c.rotation)[0]
  near(dist(det.position, along(c.position, direction, predicted.x)), 0)
  assert.ok(det.position[2] > c.position[2])
  const spot = (offset: number) => {
    det.position = along(next.detector.position, direction, offset)
    const hits = trace(saved).readings[det.id]
    assert.equal(hits.length, predicted.count)
    const stats = statistics(hits)
    return Math.hypot(stats.width, stats.height) / 4
  }
  const minimum = spot(0)
  near(minimum, predicted.rms)
  assert.ok(spot(-0.5 * mm) > minimum && spot(0.5 * mm) > minimum)
})

test('the fitted image position keeps transverse displacement and separates real from virtual', () => {
  const p = experiment('imaging'),
    lens = p.parts[1]
  const estimate = focus(trace(p), lens)!
  near(estimate.rms, 0)
  near(estimate.x, 320 * mm)
  near(estimate.u, -12 * mm)
  const target: Vec = [0.32, -0.012, 0.13]
  near(dist(estimate.world, target), 0)
  p.parts[0].position[0] = -0.08
  assert.equal(focus(trace(p), lens)?.sense, 'virtual')
  assert.ok('error' in placeAtFocus(p, trace(p), lens))
  const mirror = experiment('mirror-focus')
  const reflected = focus(trace(mirror), mirror.parts[1])!
  assert.ok(reflected.x < 0)
  assert.equal(reflected.sense, 'real')
  const camera = experiment('camera')
  assert.equal(focus(trace(camera), camera.parts[1]), null)
})

test('detector positioning preserves a locked, clipped, obstructed or out-of-bounds bench', () => {
  for (const reason of ['locked', 'obstructed', 'clipped', 'outside', 'moved', 'grouped']) {
    const p = experiment('imaging'),
      lens = p.parts[1],
      det = p.parts[2]
    if (reason === 'locked') det.locked = true
    if (reason === 'obstructed') p.parts.push(placed('filter', 160))
    if (reason === 'clipped') det.params.width = 0.01
    if (reason === 'outside') p.parts[0].position[0] = -0.18
    if (reason === 'moved') p.realism.enabled = true
    if (reason === 'grouped') det.group = 'pair'
    const original = serialize(p)
    assert.ok('error' in placeAtFocus(p, trace(p), lens), reason)
    assert.equal(serialize(p), original)
  }
})

test('vertical and opposed beams leave undefined angles unreported', () => {
  const p = emptyProject()
  const laser = placed('laser', 0),
    detector = placed('screen', 0, 0, 0, {}, 350)
  laser.rotation[1] = detector.rotation[1] = -90 * deg
  p.parts = [laser, detector]
  const a = statistics(trace(p).readings[detector.id])
  near(a.elevation, Math.PI / 2)
  near(a.angularSpread, 0)
  assert.ok(Number.isNaN(a.angle))
  const cfg = {
    ...suggested(p)!,
    component: laser.id,
    key: 'rot1',
    start: -90,
    end: -87,
    step: 1,
    metric: 'elevation',
  }
  near(sweepRow(p, cfg, 0).y!, 90)
  near(sweepRow(p, cfg, 1).y!, 89)
  const other = placed('laser', 0, 0, 0, {}, 570)
  other.rotation[1] = 90 * deg
  p.parts.push(other)
  const b = statistics(trace(p).readings[detector.id])
  assert.ok(Number.isNaN(b.elevation) && Number.isNaN(b.angle) && Number.isNaN(b.angularSpread))
  assert.equal(sweepRow(p, cfg, 0).y, null)
})
