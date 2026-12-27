import assert from 'node:assert/strict'
import test from 'node:test'
import { available, capabilitiesFor, proposed } from '../src/lab/capabilities'

test('both editions retain all shipped workflows offline', () => {
  const free = capabilitiesFor('free')
  assert.deepEqual(free, capabilitiesFor('pro'))
  assert.deepEqual([...free], available)
  assert.ok(free.has('sweeps') && free.has('customMaterials') && free.has('offline'))
  for (const feature of proposed) assert.ok(!free.has(feature))
})
