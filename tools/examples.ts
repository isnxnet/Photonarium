import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { experiment, placed } from '../src/lab/experiments'
import { parse, serialize } from '../src/lab/files'
import { emptyProject, type Project } from '../src/lab/project'
import { sampleCount, sweepError, sweepRow } from '../src/lab/sweep'
import { deg, mm, nm, um } from '../src/physics/math'
import { focus, statistics } from '../src/physics/measure'
import { trace } from '../src/physics/trace'

mkdirSync('examples', { recursive: true })
function write(name: string, setup: Project) {
  const text = serialize(setup)
  const p = parse(text)
  const config = p.analysis.sweep!
  const t = trace(p)
  assert.equal(sweepError(p, config), null)
  assert.deepEqual(t.warnings, [])
  assert.ok(t.energy.detected + t.energy.reference > 0)
  let min = Infinity,
    max = -Infinity
  const count = sampleCount(config)
  for (let i = 0; i < count; i++) {
    const row = sweepRow(p, config, i)
    assert.ok(row.y !== null && Number.isFinite(row.y), name + ' trial ' + i)
    min = Math.min(min, row.y)
    max = Math.max(max, row.y)
  }
  assert.ok(max > min)
  writeFileSync('examples/' + name + '.photonarium.json', text + '\n')
  console.log(name + '  ' + count + ' trials, ' + min.toPrecision(5) + ' to ' + max.toPrecision(5))
}

{
  const p = experiment('young')
  p.title = 'Fringe scanner'
  p.experiment = ''
  const det = p.parts[2]
  det.params.width = 6 * mm
  det.params.height = 12 * mm
  det.name = 'Scanning screen'
  p.analysis.sweep = {
    component: det.id,
    key: 'pos1',
    start: -15,
    end: 15,
    step: 0.1,
    metric: 'sensor',
    detector: det.id,
  }
  write('fringe-scanner', p)
}
{
  const p = emptyProject('Folded Gaussian polarimeter')
  const wave = 532 * nm
  p.parts = [
    placed('gaussian', -370, -152, 0, { waist: 2.5 * mm, wavelength: wave }),
    placed('polarizer', -145, -152, 0, { axis: 30 * deg }),
    placed('mirror', 110, -152, -45, { reflectivity: 0.84 }),
    placed('filter', 110, 30, 90, { wavelength: wave, peak: 0.8 }),
    placed('photodiode', 110, 230, 90, { diameter: 6 * mm }),
  ]
  p.parts.forEach((c, i) => (c.id = 'polarimeter-' + i))
  const det = p.parts[4]
  p.analysis = {
    chart: 'profile',
    detector: det.id,
    sweep: {
      component: p.parts[1].id,
      key: 'axis',
      start: 0,
      end: 180,
      step: 1,
      metric: 'power',
      detector: det.id,
    },
  }
  p.settings.wavefronts = true
  write('folded-polarimeter', p)
}
{
  const p = experiment('malus')
  p.title = 'Readout saturation and noise'
  p.experiment = ''
  p.realism = {
    ...p.realism,
    enabled: true,
    seed: 48031,
    position: 0,
    tilt: 0,
    curvature: 0,
    mirrorLoss: 0,
    bulk: 0,
    background: 50e-6,
    noise: 30e-6,
    saturation: 0.0035,
    bits: 6,
  }
  p.analysis.sweep = {
    component: p.parts[1].id,
    key: 'axis',
    start: 0,
    end: 180,
    step: 1,
    metric: 'indicated',
    detector: p.analysis.detector,
  }
  write('readout-noise', p)
}
{
  const p = emptyProject('Ghosts in a parallel plate')
  p.parts = [
    placed('laser', -340, -130, 24, { wavelength: 610 * nm }),
    placed('block', 0, 0, 0, { width: 0.212, thickness: 0.09, height: 0.12 }),
    placed('screen', 300, 128, 24, { width: 0.295, height: 0.17 }),
  ]
  p.parts.forEach((c, i) => (c.id = 'plate-' + i))
  p.parts[1].material = 'sf11'
  p.settings.ghosts = true
  p.settings.depth = 28
  p.settings.style = 'rays'
  const det = p.parts[2]
  p.analysis = {
    chart: 'spot',
    detector: det.id,
    sweep: {
      component: p.parts[1].id,
      key: 'testIndex',
      start: 1.35,
      end: 2,
      step: 0.005,
      metric: 'center',
      detector: det.id,
    },
  }
  assert.ok(trace(p).readings[det.id].length > 1)
  write('plate-ghosts', p)
}

{
  const p = emptyProject('Finite detector sampling')
  const beam = placed('bundle', -200, 0, 0, { diameter: 50 * mm, samples: 401 })
  const meter = placed('power', 200, 25, 0, { diameter: 50 * mm })
  beam.id = 'uniform-pupil'
  meter.id = 'offset-detector'
  p.parts = [beam, meter]
  p.analysis = {
    chart: 'spot',
    detector: meter.id,
    sweep: {
      component: beam.id,
      key: 'samples',
      start: 21,
      end: 401,
      step: 5,
      metric: 'transmission',
      detector: meter.id,
    },
  }
  p.settings.style = 'envelope'
  write('finite-detector', p)
  samplingStudy(p)
}

/** Show where a small ray count is most visible. Do not assume monotonic
 * convergence of binary detector-edge decisions with a spiral sample. */
function samplingStudy(clipping: Project) {
  const lens = experiment('focus')
  const prism = experiment('dispersion')
  const exact = 2 / 3 - Math.sqrt(3) / (2 * Math.PI)
  const rows = [
    'density,prism_samples,detected_mW,centroid_U_mm,lens_rays,focus_local_X_mm,rms_radius_um,disk_rays,disk_hits,detected_percent,area_percent,error_percentage_points',
  ]
  for (const d of [0.25, 0.5, 1, 2, 4]) {
    for (const project of [lens, prism, clipping]) project.settings.density = d
    const white = trace(prism),
      beam = trace(lens),
      pupil = trace(clipping)
    const meter = statistics(white.readings[prism.analysis.detector])
    const fitted = focus(beam, lens.parts[1])!
    const fraction = pupil.energy.detected / pupil.emitted
    const hits = pupil.readings[clipping.analysis.detector].length
    assert.ok(Math.abs(fraction - hits / pupil.rays) < 1e-12)
    if (d === 4) assert.ok(Math.abs(fraction - exact) < 0.002)
    for (const run of [white, beam, pupil]) assert.equal(run.energy.limited, 0)
    const record = [
      d,
      white.rays,
      1000 * meter.power,
      meter.u / mm,
      beam.rays,
      fitted.x / mm,
      fitted.rms / um,
      pupil.rays,
      hits,
      100 * fraction,
      100 * exact,
      100 * (fraction - exact),
    ]
    assert.ok(record.every(Number.isFinite))
    rows.push(record.map((n) => Number(n.toPrecision(12))).join(','))
  }
  writeFileSync('examples/sampling.csv', rows.join('\r\n') + '\r\n')
}
