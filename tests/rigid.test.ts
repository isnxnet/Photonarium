import assert from 'node:assert/strict'
import { test } from 'node:test'
import { experiment, guides } from '../src/lab/experiments'
import { rigidMove } from '../src/lab/transforms'
import { deg } from '../src/physics/math'
import { trace } from '../src/physics/trace'

test('rotating entire experiments into vertical and oblique planes preserves detector coordinates, powers and fields', () => {
  // Move clear of the fixed, absorbing breadboard before rotating. Include
  // both Euler poles, arbitrary roll and compound rotations of folded paths.
  const angles = [
    [0, -90, 0],
    [0, 90, 0],
    [70, 0, -45],
    [32, -72, 150],
    [160, 65, 125],
    [0, 0, 135],
  ] as const
  for (const { id } of guides) {
    const p = experiment(id)
    p.settings.boardWidth = p.settings.boardDepth = 2
    const ref = trace(p)
    const ids = p.parts.map((c) => c.id)
    for (const [roll, pitch, yaw] of angles) {
      const label = id + ' ' + [roll, pitch, yaw].join(', ')
      const moved = rigidMove(p, ids, [0, 0, 0.85], [roll * deg, pitch * deg, yaw * deg])
      const result = trace(moved)
      assert.deepEqual(result.warnings, [], label)
      assert.ok(Math.abs(ref.energy.detected - result.energy.detected) < 1e-12, label + ' total W')
      assert.deepEqual(Object.keys(result.fields), Object.keys(ref.fields), label)
      for (const [det, hits] of Object.entries(ref.readings)) {
        const rotated = result.readings[det]
        assert.equal(rotated.length, hits.length, label)
        for (const [i, hit] of hits.entries()) {
          const other = rotated[i]
          assert.equal(other.source, hit.source, label)
          assert.equal(other.wavelength, hit.wavelength, label)
          for (const key of ['u', 'v', 'length', 'opl', 'power'] as const)
            assert.ok(Math.abs(hit[key] - other[key]) < 1e-12, label + ' ' + det + ' ' + key)
        }
        const original = ref.fields[det]
        if (!original) continue
        const field = result.fields[det]
        assert.equal(field.model, original.model, label)
        assert.equal(field.profile.length, original.profile.length, label)
        assert.ok(
          field.profile.every((x, i) => Math.abs(x - original.profile[i]) < 1e-9),
          label + ' relative intensity',
        )
      }
    }
  }
})
