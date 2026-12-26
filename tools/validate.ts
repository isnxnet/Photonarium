import { mkdirSync, writeFileSync } from 'node:fs'
import { experiment, guides, placed } from '../src/lab/experiments'
import { parse, serialize } from '../src/lab/files'
import { emptyProject } from '../src/lab/project'
import { suggested, sweepRow } from '../src/lab/sweep'
import { gaussianRectangle } from '../src/physics/gaussian'
import { abbe, indexAt } from '../src/physics/materials'
import { deg, mm, nm, um, X } from '../src/physics/math'
import { focus, statistics } from '../src/physics/measure'
import { criticalAngle, refract } from '../src/physics/optics'
import { circularMTF, longitudinal } from '../src/physics/quality'
import { trace } from '../src/physics/trace'
import { besselJ1, fresnelCS, gaussian } from '../src/physics/waves'

type Result = {
  name: string
  unit: string
  value: number
  reference: number
  error: number
  tolerance: number
  pass: boolean
}
const results: Result[] = []
function check(name: string, unit: string, value: number, reference: number, tolerance: number) {
  const error = Math.abs(value - reference)
  results.push({
    name,
    unit,
    value,
    reference,
    error,
    tolerance,
    pass: Number.isFinite(error) && error <= tolerance,
  })
}
const reflection = trace(experiment('reflection')).segments[0]
check('Plane reflection at 60°', '°', reflection.exitAngle / deg, 60, 1e-10)
{
  const p = emptyProject()
  const mirror = placed('mirror', 0),
    screen = placed('screen', 0, 0, 0, {}, 350)
  mirror.rotation[1] = 45 * deg
  screen.rotation[1] = -90 * deg
  p.parts = [placed('laser', -300), mirror, screen]
  const t = trace(p)
  check(
    'Elevation after a 45° vertical fold',
    '°',
    statistics(t.readings[screen.id]).elevation / deg,
    90,
    1e-10,
  )
}
check(
  'Raised beam, two reflections',
  'mm',
  trace(experiment('steering')).segments.at(-1)!.opl / mm,
  940,
  1e-9,
)
const r = refract([Math.sqrt(3) / 2, 0.5, 0], X, 1, 1.5)
check('Snell, air to n = 1.5 at 30°', '°', Math.asin(r.direction[1]) / deg, 19.471220634491, 1e-10)
check('Critical angle, 1.5 to air', '°', criticalAngle(1.5, 1)! / deg, 41.810314895779, 1e-10)
check('Fresnel reflectance at normal incidence', 'fraction', refract(X, X, 1, 1.5).R, 0.04, 1e-12)
check(
  'Fresnel transmission at 45°',
  'fraction',
  refract([Math.SQRT1_2, Math.SQRT1_2, 0], X, 1, 1.5).T,
  0.949760088987764,
  1e-12,
)
{
  const p = emptyProject(),
    block = placed('block', 0)
  p.materials = [{ id: 'mat', name: 'Example', index: 1.5, absorption: 3 }]
  block.material = 'mat'
  p.parts = [placed('laser', -300), block, placed('screen', 300)]
  const t = trace(p)
  check(
    'Absorbing slab, primary transmission',
    'fraction',
    t.energy.detected / t.emitted,
    0.96 ** 2 * Math.exp(-0.18),
    1e-12,
  )
  check('Optical path across 60 mm slab', 'mm', t.segments.at(-1)!.opl / mm, 630, 1e-10)
}
{
  const p = experiment('imaging'),
    t = trace(p)
  check('Thin lens, s = 320 mm and f = 160 mm', 'mm', focus(t, p.parts[1])!.x / mm, 320, 1e-8)
  check(
    'Signed transverse magnification',
    '×',
    statistics(t.readings[p.analysis.detector]).u / (12 * mm),
    -1,
    1e-10,
  )
}
{
  const p = emptyProject()
  p.parts = [
    placed('directional', -300, 0, 0, { diameter: 0.002, samples: 3 }),
    placed('concaveMirror', 0, 0, 0, { radius: 0.4 }),
  ]
  check('Concave mirror, 1 mm marginal height', 'mm', -focus(trace(p), p.parts[1])!.x / mm, 200, 0.001)
}
{
  // Independent detector scan. With linear propagation, the weighted mean
  // squared pair separation is quadratic in plane position. Its vertex is
  // the RMS minimum without using any fitted slopes or centroids.
  const p = experiment('focus'),
    lens = p.parts[1],
    det = p.parts[2]
  const fit = focus(trace(p), lens)!
  const center = 220 * mm,
    step = 20 * mm
  function variance(x: number) {
    det.position[0] = x
    const hits = trace(p).readings[det.id]
    if (hits.length !== 121) throw Error('A ray missed the reference plane')
    let sum = 0,
      power = 0
    for (const a of hits) {
      power += a.power
      for (const b of hits) sum += a.power * b.power * ((a.u - b.u) ** 2 + (a.v - b.v) ** 2)
    }
    return sum / (2 * power ** 2)
  }
  const left = variance(center - step),
    middle = variance(center),
    right = variance(center + step)
  const vertex = center + ((step / 2) * (left - right)) / (left - 2 * middle + right)
  check(
    'Physical lens, focal plane from three detector positions',
    'mm',
    fit.world[0] / mm,
    vertex / mm,
    1e-8,
  )
  check(
    'RMS radius from pairwise distances at focus',
    'µm',
    fit.rms / um,
    Math.sqrt(variance(vertex)) / um,
    1e-7,
  )
}
for (const id of ['kepler', 'galileo']) {
  const p = experiment(id)
  const stats = statistics(trace(p).readings[p.analysis.detector])
  check(
    id === 'kepler' ? 'Keplerian telescope slope ratio' : 'Galilean telescope slope ratio',
    '×',
    Math.tan(stats.angle) / Math.tan(p.parts[0].rotation[2]),
    id === 'kepler' ? -3 : 3,
    1e-10,
  )
}
{
  const p = experiment('microscope')
  p.parts[0].position[1] = mm
  check(
    'Two-stage microscope magnification',
    '×',
    statistics(trace(p).readings[p.analysis.detector]).u / mm,
    ((80 / 19) * 70) / 60,
    1e-9,
  )
}
for (const [id, name, target, tol] of [
  ['young', 'Double slit first peak spacing', (532e-9 * 0.46) / 80e-6 / mm, 0.08],
  ['slit', 'Single slit first zero', (532e-9 * 0.46) / 16e-6 / mm, 0.04],
  ['airy', 'Airy first minimum', (1.2196698913 * 532e-9 * 0.46) / 45e-6 / mm, 0.02],
  ['grating', 'Grating first order', (532e-9 * 0.46) / 20e-6 / mm, 0.2],
] as const) {
  const p = experiment(id)
  const row = sweepRow(p, { ...suggested(p)!, start: 532, end: 533, step: 1 }, 0)
  check(name + ' at 532 nm', 'mm', row.y ?? NaN, target, tol)
}
check('Bessel J₁(20)', '1', besselJ1(20), 0.06683312417585005, 1e-10)
check('Fresnel C(3)', '1', fresnelCS(3)[0], 0.6057207892976856, 3e-6)
check('Fresnel S(6)', '1', fresnelCS(6)[1], 0.4469607612369303, 3e-6)
check('Circular MTF at half cutoff', '1', circularMTF(0.5), 0.3910022189557706, 1e-12)
check(
  'Gaussian radius at one Rayleigh length',
  'µm',
  gaussian(60 * um, (Math.PI * (60 * um) ** 2) / (532 * nm), 532 * nm).radius / um,
  60 * Math.SQRT2,
  1e-9,
)
check(
  'Gaussian power in a ±σ square',
  'fraction',
  gaussianRectangle(2, 2, 0, 0, 2),
  0.6826894921370859 ** 2,
  1e-12,
)
{
  const p = experiment('beam-waist')
  check(
    'Refocused 200 µm waist radius',
    'µm',
    trace(p).fields[p.analysis.detector].radius! / um,
    (532 * nm * 0.2) / (Math.PI * 200 * um) / um,
    1e-9,
  )
}
{
  const p = experiment('malus')
  let max = 0
  for (let i = 0; i <= 180; i++) {
    p.parts[1].params.axis = i * deg
    const t = trace(p)
    max = Math.max(max, Math.abs(t.energy.detected / t.emitted - Math.cos(i * deg) ** 2))
  }
  check('Maximum Malus residual, 181 angles', 'fraction', max, 0, 1e-12)
}
{
  const p = experiment('michelson')
  let max = 0
  for (let i = 0; i <= 100; i++) {
    p.parts[2].params.travel = (632.8 * nm * i) / 100
    const t = trace(p)
    max = Math.max(max, Math.abs(t.energy.detected / t.emitted - Math.cos((2 * Math.PI * i) / 100) ** 2))
  }
  check('Maximum Michelson residual, 101 positions', 'fraction', max, 0, 5e-9)
}
check('N-BK7 index at 587.56 nm', '1', indexAt('bk7', 587.56 * nm), 1.5168, 5e-6)
check('N-SF11 index at 587.56 nm', '1', indexAt('sf11', 587.56 * nm), 1.78472, 6e-6)
check('N-SF11 Abbe number', '1', abbe('sf11'), 25.68, 0.01)
check('Fused silica at 632.8 nm', '1', indexAt('silica', 632.8 * nm), 1.45702, 1e-5)
check('Water at 589 nm', '1', indexAt('water', 589 * nm), 1.333, 0.001)
check('PMMA at 589 nm', '1', indexAt('acrylic', 589 * nm), 1.491, 0.001)
{
  const p = experiment('achromat')
  const [source, , flint] = p.parts
  source.params.diameter = 2 * mm
  const at = (w: number) => {
    source.params.wavelength = w * nm
    const t = trace(p)
    return { x: focus(t, flint)!.x, paraxial: longitudinal(t)!.paraxial }
  }
  const blue = at(486.13),
    red = at(656.27),
    green = at(587.56)
  check(
    'Doublet F–C separation, paraxial design goal',
    'µm',
    Math.abs(blue.paraxial - red.paraxial) / um,
    0,
    1,
  )
  check('Doublet F–C separation, 2 mm beam', 'µm', Math.abs(blue.x - red.x) / um, 0, 1)
  check('Doublet focus at 587.56 nm, 2 mm beam', 'mm', green.x / mm, green.paraxial / mm, 0.025)
}
{
  const p = experiment('young')
  const [src, mask, det] = p.parts
  det.params.width = 6 * mm
  const s = {
    component: det.id,
    key: 'pos1',
    start: -15,
    end: 15,
    step: 0.5,
    metric: 'sensor',
    detector: det.id,
  }
  let max = 0
  for (let i = 0; i <= 60; i++) {
    const row = sweepRow(p, s, i)
    const angle = Math.atan((row.x * mm) / (det.position[0] - mask.position[0]))
    const arg = (Math.PI * Math.sin(angle)) / src.params.wavelength
    const a = arg * mask.params.slitWidth
    const theory = a === 0 ? 1 : ((Math.sin(a) / a) * Math.cos(arg * mask.params.spacing)) ** 2
    max = Math.max(max, Math.abs((row.y ?? NaN) - theory))
  }
  check('Peak double-slit scan residual, 61 positions', 'relative', max, 0, 1e-12)
}
{
  const p = emptyProject(),
    waist = 0.4 * mm,
    wavelength = 532 * nm
  p.parts = [
    placed('gaussian', -400, 0, 0, { waist, wavelength }),
    placed('polarizer', -200, 0, 0, { axis: 60 * deg }),
    placed('mirror', 0, 0, -45, { reflectivity: 0.84 }),
    placed('filter', 0, 135, 90, { wavelength, peak: 0.8 }),
    placed('photodiode', 0, 300, 90, { diameter: 2 * mm }),
  ]
  const t = trace(p)
  const r2 = waist ** 2 + ((wavelength * 0.7) / (Math.PI * waist)) ** 2
  const theory = (1 - Math.exp((-2 * mm ** 2) / r2)) * 0.25 * 0.84 * 0.8
  check('Folded Gaussian, analyzer and filter', 'fraction', t.energy.detected / t.emitted, theory, 1e-12)
}
let energy = 0,
  restored = 0
for (const guide of guides)
  for (const limited of [false, true]) {
    const p = experiment(guide.id)
    if (limited) Object.assign(p.settings, { ghosts: true, depth: 3, maxRays: 71, branches: 1 })
    const t = trace(p)
    energy = Math.max(energy, Math.abs(Object.values(t.energy).reduce((s, n) => s + n, 0) - t.emitted))
    restored = Math.max(restored, Math.abs(trace(parse(serialize(p))).energy.detected - t.energy.detected))
  }
check('Maximum power balance residual, ' + guides.length * 2 + ' runs', 'W', energy, 0, 1e-12)
check('Largest change in detected power after JSON restoration', 'W', restored, 0, 0)

const fmt = (x: number) =>
  x === 0 ? '0' : Math.abs(x) < 1e-5 ? x.toExponential(3) : String(Number(x.toPrecision(10)))
const passed = results.filter((r) => r.pass).length
const lines = [
  '# Numerical verification results',
  '',
  '**' +
    passed +
    ' of ' +
    results.length +
    ' comparisons passed.** Run `npm run validate` from the project root to regenerate this file and the full precision [JSON data](verification.json).',
  '',
  'Each tolerance is an absolute acceptance bound in the stated units. Displayed values are rounded after comparison. The diffraction positions use sampled profiles and small-angle references. Their differences include finite-envelope and finite-angle effects. See the [scientific validation notes](SCIENTIFIC_VALIDATION.md) for scope and sources.',
  '',
  '| Check | Unit | Simulated | Reference | Absolute error | Tolerance | Result |',
  '| --- | --- | ---: | ---: | ---: | ---: | --- |',
  ...results.map(
    (r) =>
      '| ' +
      [
        r.name,
        r.unit,
        fmt(r.value),
        fmt(r.reference),
        fmt(r.error),
        fmt(r.tolerance),
        r.pass ? 'Pass' : 'FAIL',
      ].join(' | ') +
      ' |',
  ),
  '',
]
mkdirSync('docs', { recursive: true })
writeFileSync('docs/verification.json', JSON.stringify(results, null, 2) + '\n')
writeFileSync('docs/VERIFICATION_RESULTS.md', lines.join('\n'))
console.log(passed + '/' + results.length + ' numerical checks passed.')
if (passed !== results.length) {
  console.error(results.filter((r) => !r.pass))
  process.exitCode = 1
}
