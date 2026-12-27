import { readFileSync } from 'node:fs'

// Pick a stopped simulator on the newest available iOS runtime, leaving any
// already-running devices alone. Numeric ordering matters for e.g. 26.10.
export function selectDevice(devices, family) {
  const runtimes = Object.keys(devices)
    .filter((id) => id.includes('.iOS-'))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
  for (const runtime of runtimes) {
    const device = devices[runtime].find(
      (d) => d.isAvailable && d.state === 'Shutdown' && d.name.startsWith(family),
    )
    if (device) return device.udid
  }
  throw Error('No available stopped ' + family + ' simulator')
}

if (import.meta.main) {
  console.log(selectDevice(JSON.parse(readFileSync(process.argv[2], 'utf8')).devices, process.argv[3]))
}
