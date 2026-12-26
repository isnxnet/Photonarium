import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { performance } from 'node:perf_hooks'
import { experiment, placed } from '../src/lab/experiments'
import { trace } from '../src/physics/trace'
const cases = []
console.log('Case | Parts | Segments | Median ms | P95 ms')
const stress = process.argv.includes('--stress')
for (const id of [
  'dispersion',
  'focus',
  'camera',
  'young',
  'near',
  'airy',
  'beam-waist',
  'achromat',
  'profiling',
  'michelson',
  'dispersion-ghosts',
  ...(stress ? ['dense', 'budget'] : []),
]) {
  const p = experiment(id === 'dense' || id === 'budget' ? 'focus' : id.replace('-ghosts', ''))
  if (id.endsWith('-ghosts')) p.settings.ghosts = true
  const heavy = ['dense', 'budget'].includes(id)
  if (heavy) {
    p.settings.density = 4
    p.parts[0].params.samples = 401
    for (const sign of [-1, 1])
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 12; j++)
          p.parts.push(placed('convex', -520 + 95 * j, sign * (110 + 75 * k), 0, { diameter: 0.052 }))
    if (id === 'budget') {
      p.settings.maxRays = 500
      for (let i = 0; i < 40; i++) p.parts.push(placed('target', -405, 0, 0, { samples: 101 }))
    }
  }
  const warm = heavy ? 4 : 30,
    repeats = heavy ? 20 : 200
  for (let i = 0; i < warm; i++) trace(p)
  const times = []
  for (let i = 0; i < repeats; i++) {
    const t = performance.now()
    trace(p)
    times.push(performance.now() - t)
  }
  times.sort((a, b) => a - b)
  const median_ms = (times[repeats / 2 - 1] + times[repeats / 2]) / 2
  const p95_ms = times[Math.ceil(repeats * 0.95) - 1]
  const t = trace(p)
  cases.push({
    id,
    parts: p.parts.length,
    segments: t.segments.length,
    limited_fraction: t.energy.limited / t.emitted,
    warm,
    repeats,
    median_ms,
    p95_ms,
  })
  console.log([id, p.parts.length, t.segments.length, median_ms.toFixed(3), p95_ms.toFixed(3)].join(' | '))
}
mkdirSync('artifacts', { recursive: true })
writeFileSync(
  'artifacts/physics-benchmarks.json',
  JSON.stringify(
    { node: process.version, platform: process.platform, cpu: cpus()[0].model, cases },
    null,
    2,
  ) + '\n',
)
