import assert from 'node:assert/strict'
import test from 'node:test'
import { refract } from '../src/physics/optics'
import { X } from '../src/physics/math'

test('lossless unpolarized Brewster reflectance across index contrasts in both directions', () => {
  // At tan(theta_B) = n2/n1, Rp vanishes and Rs = cos²(2 theta_B).
  // Compare dimensionless power fractions, with an absolute roundoff allowance.
  for (const ratio of [1.1, 4 / 3, 1.5, 1.8, 2.4]) {
    for (const [from, to] of [
      [1, ratio],
      [ratio, 1],
    ]) {
      const angle = Math.atan(to / from)
      const expected = Math.cos(2 * angle) ** 2 / 2
      const result = refract([Math.cos(angle), Math.sin(angle), 0], X, from, to)
      assert.equal(result.tir, false)
      assert.ok(Math.abs(result.R - expected) < 1e-12, from + ' to ' + to)
      assert.ok(Math.abs(result.T - (1 - expected)) < 1e-12)
    }
  }
})
