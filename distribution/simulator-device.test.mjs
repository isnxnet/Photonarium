import test from 'node:test'
import assert from 'node:assert/strict'
import { selectDevice } from './simulator-device.mjs'

test('select newest matching stopped simulator without disturbing booted devices', () => {
  const phone = { name: 'iPhone 17', isAvailable: true, state: 'Shutdown', udid: 'old' }
  const devices = {
    'com.apple.CoreSimulator.SimRuntime.iOS-26-9': [phone],
    'com.apple.CoreSimulator.SimRuntime.iOS-26-10': [
      { ...phone, state: 'Booted' },
      { ...phone, isAvailable: false },
      { ...phone, name: 'iPad Pro', udid: 'tablet' },
      { ...phone, udid: 'new' },
    ],
  }
  assert.equal(selectDevice(devices, 'iPhone'), 'new')
  assert.equal(selectDevice(devices, 'iPad'), 'tablet')
  assert.throws(() => selectDevice({}, 'iPad'), /No available stopped iPad/)
})
