import { geometryError } from '../physics/geometry'
import { indexAt } from '../physics/materials'
import { basis, deg, dot, mm, sub } from '../physics/math'
import { focus, statistics, targetBlur } from '../physics/measure'
import { axis } from '../physics/polarization'
import { longitudinal } from '../physics/quality'
import { trace, type Trace } from '../physics/trace'
import { intensityAt, type Field } from '../physics/waves'
import { catalog, field, withParam, type Field as Parameter, type Part } from './catalog'
import type { Project, Sweep } from './project'

export const metrics = {
  power: ['Detector power', 'mW'],
  indicated: ['Meter reading', 'mW'],
  transmission: ['Power fraction', '%'],
  center: ['Centroid U', 'mm'],
  centerV: ['Centroid V', 'mm'],
  blur: ['Target point blur · RMS', 'mm'],
  width: ['Beam width · 4σ', 'mm'],
  angle: ['Output azimuth', '°'],
  elevation: ['Output elevation', '°'],
  span: ['Full beam span', 'mm'],
  angular: ['Angular span', '°'],
  opl: ['Optical path length', 'mm'],
  focus: ['Axial focus', 'mm'],
  fringes: ['Fringe spacing', 'mm'],
  minimum: ['First minimum', 'mm'],
  diameter: ['Gaussian diameter', 'mm'],
  central: ['On-axis intensity', 'rel.'],
  sensor: ['Detector center intensity', 'rel.'],
} as const
export type Metric = keyof typeof metrics
export type StepResult = { x: number; y: number | null; theory?: number; reason?: string }
export type Series = {
  setup: Project
  rows: StepResult[]
  config: Sweep
  source: string
  parameter: string
  output: string
  detector: string
  xUnit: string
  yUnit: string
  title: string
}
export function sweepFields(c: Part, p: Project): Parameter[] {
  const s = p.settings
  const position = ['X', 'Y', 'Z'].map((axis, i) => {
    const max = [s.boardWidth * 500, s.boardDepth * 500, 2000][i]
    return field('pos' + i, axis + ' position', 'mm', c.position[i] / mm, i === 2 ? 5 : -max, max, 1)
  })
  const rotation = ['X', 'Y', 'Z'].map((axis, i) =>
    field('rot' + i, axis + ' rotation', '°', c.rotation[i] / deg, -3600, 3600, 0.1),
  )
  const index =
    catalog[c.kind].model === 'dielectric'
      ? [field('testIndex', 'Constant index n', '', indexAt(c.material, 587.56e-9, p.materials), 1, 4, 0.001)]
      : []
  return [...catalog[c.kind].fields, ...index, ...position, ...rotation]
}
export function valueOf(c: Part, f: Parameter) {
  if (f.key === 'testIndex') return f.initial
  return (
    (f.key.startsWith('pos')
      ? c.position[+f.key[3]]
      : f.key.startsWith('rot')
        ? c.rotation[+f.key[3]]
        : c.params[f.key]) / f.factor
  )
}
function withValue(c: Part, f: Parameter, x: number) {
  const key = f.key
  if (key.startsWith('pos') || key.startsWith('rot')) {
    const copy = key.startsWith('pos') ? 'position' : 'rotation'
    c = { ...c, [copy]: [...c[copy]] }
    c[copy][+key[3]] = x * f.factor
    return c
  }
  return withParam(c, key, x * f.factor)
}
export function suggested(p: Project, selected?: string): Sweep | null {
  const parts = p.parts.filter((c) => c.enabled)
  const first = (kind: string) => parts.find((c) => c.kind === kind)
  const detector =
    parts.find((c) => c.id === p.analysis.detector) ?? parts.find((c) => catalog[c.kind].model === 'detector')
  const primary = parts.find((c) => c.id === selected) ?? parts[0]
  if (!primary) return null
  function setup(c: Part, key: string, start: number, end: number, step: number, metric: Metric): Sweep {
    return { component: c.id, key, start, end, step, metric, detector: detector?.id ?? '' }
  }
  if (first('stageMirror') && p.settings.coherent)
    return setup(first('stageMirror')!, 'travel', -632.8, 632.8, 3.164, 'power')
  if (p.experiment === 'camera' && detector) return setup(detector, 'pos0', 200, 380, 2, 'blur')
  if (p.experiment === 'achromat' && first('bundle'))
    return setup(first('bundle')!, 'wavelength', 420, 700, 2, 'focus')
  if (p.experiment === 'color-focus' && first('bundle'))
    return setup(first('bundle')!, 'wavelength', 400, 720, 4, 'focus')
  if (p.experiment === 'steering' && first('mirror'))
    return setup(first('mirror')!, 'rot1', 23, 27, 0.05, 'centerV')
  if (p.experiment === 'reflection' && first('mirror'))
    return setup(first('mirror')!, 'rot2', -94, -86, 0.1, 'angle')
  if (p.experiment === 'snell' && first('block'))
    return setup(first('block')!, 'rot2', -32, 10, 0.5, 'center')
  if (p.experiment === 'tir' && first('rightPrism'))
    return setup(first('rightPrism')!, 'testIndex', 1.3, 1.55, 0.002, 'power')
  if (p.experiment === 'diverging' && first('concave'))
    return setup(first('concave')!, 'radius', 120, 450, 5, 'focus')
  if (p.experiment === 'profiling' && first('bundle'))
    return setup(first('bundle')!, 'diameter', 5, 100, 1, 'width')
  if (first('polarizer')) return setup(first('polarizer')!, 'axis', 0, 180, 2, 'power')
  if (p.experiment === 'beam-waist' && first('gaussian') && detector)
    return setup(detector, 'pos0', 25, 375, 2.5, 'diameter')
  if (first('gaussian') && detector)
    return setup(detector, 'pos0', -150, Math.min(480, p.settings.boardWidth * 500), 10, 'diameter')
  const mask = parts.find((c) => catalog[c.kind].model === 'mask'),
    laser = first('laser')
  if (mask && laser)
    return setup(
      laser,
      'wavelength',
      400,
      710,
      5,
      mask.kind === 'single' || mask.kind === 'circle'
        ? 'minimum'
        : mask.kind === 'nearSlit'
          ? 'central'
          : 'fringes',
    )
  if (first('prism') && detector) return setup(first('prism')!, 'rot2', -12, 2, 0.25, 'power')
  if (['kepler', 'galileo', 'expander'].includes(p.experiment)) {
    const eye = parts.filter((c) => c.kind === 'ideal')[1]
    if (eye) return setup(eye, 'pos0', eye.position[0] / mm - 40, eye.position[0] / mm + 40, 1, 'angular')
  }
  if (p.experiment === 'collimation' && first('diverging'))
    return setup(first('diverging')!, 'pos0', -390, -290, 1, 'angular')
  if (p.experiment === 'microscope' && first('diverging'))
    return setup(first('diverging')!, 'pos1', -4, 4, 0.2, 'center')
  if (first('ideal') && first('diverging')) return setup(first('diverging')!, 'pos0', -450, -210, 5, 'focus')
  if (first('convex')) return setup(first('convex')!, 'radius', 150, 420, 5, 'focus')
  if (first('concaveMirror')) return setup(first('concaveMirror')!, 'radius', 200, 700, 5, 'focus')
  if (first('splitter')) return setup(first('splitter')!, 'reflectivity', 0, 100, 2, 'power')
  if (detector) return setup(detector, 'pos1', -90, 90, 2, 'power')
  return setup(primary, 'rot2', -5, 5, 0.5, 'power')
}
export function rangeOf(c: Part, f: Parameter) {
  const v = valueOf(c, f)
  if (f.key === 'axis' || f.key === 'polarization') return { start: 0, end: 180, step: 2 }
  if (f.key === 'testIndex') return { start: 1.3, end: 1.9, step: 0.005 }
  if (f.unit === '%') return { start: 0, end: 100, step: 1 }
  if (f.key === 'wavelength') return { start: 400, end: 720, step: 5 }
  const range = f.key.startsWith('pos') ? 100 : f.unit === '°' ? 10 : Math.max(f.step * 5, Math.abs(v) * 0.25)
  const start = +Math.max(f.min, v - range).toFixed(5)
  const end = +Math.min(f.max, v + range).toFixed(5)
  return {
    start,
    end,
    step: Math.max(['samples', 'slits'].includes(f.key) ? 1 : 0.00001, +((end - start) / 50).toFixed(5)),
  }
}
export function sampleCount(s: Sweep) {
  return Math.floor(Math.abs(s.end - s.start) / Math.abs(s.step) + 1e-8) + 1
}
export function sweepError(p: Project, s: Sweep) {
  const c = p.parts.find((c) => c.id === s.component && c.enabled)
  if (!c) return 'Choose an enabled component.'
  const f = sweepFields(c, p).find((f) => f.key === s.key)
  if (!f || !Object.hasOwn(metrics, s.metric)) return 'Choose a parameter and measurement.'
  if (f.key === 'testIndex' && p.materials.length >= 128)
    return 'The setup cannot store another custom material.'
  if (
    s.metric !== 'focus' &&
    !p.parts.some((t) => t.id === s.detector && t.enabled && catalog[t.kind].model === 'detector')
  )
    return 'Select an active detector.'
  if (
    ![s.start, s.end, s.step].every(Number.isFinite) ||
    s.step <= 0 ||
    s.start === s.end ||
    sampleCount(s) < 2
  )
    return 'Use distinct endpoints and a positive interval.'
  if (Math.min(s.start, s.end) < f.min || Math.max(s.start, s.end) > f.max)
    return 'Use a range within ' + f.min + ' – ' + f.max + ' ' + f.unit + '.'
  if (['samples', 'slits'].includes(f.key) && ![s.start, s.end, s.step].every(Number.isInteger))
    return 'Sample counts must be whole numbers.'
  if (sampleCount(s) > 2001) return 'Increase the interval to stay within 2,001 samples.'
  return null
}
function fieldMetric(f: Field, key: string): { y: number; theory?: number } | null {
  if (key === 'sensor') return { y: intensityAt(f, 0, 0) }
  const a = f.profile,
    mid = Math.round((f.u / f.width + 0.5) * (a.length - 1)),
    dx = f.width / (a.length - 1)
  if (Math.abs(f.u) > f.width / 2 || f.cutV !== f.v) return null
  if (key === 'central') return { y: intensityAt(f, f.u, f.v) }
  if (dx > f.scale / 3) return null
  if (
    key === 'diameter' &&
    f.radius &&
    f.radius + Math.abs(f.u) < f.width / 2 &&
    (!f.disk || Math.hypot(f.radius + Math.abs(f.u), f.v) < f.width / 2)
  ) {
    const threshold = Math.exp(-2)
    for (let i = mid + 1; i < a.length; i++)
      if (a[i] <= threshold && a[i - 1] > threshold) {
        const x = i - 1 + (threshold - a[i - 1]) / (a[i] - a[i - 1])
        return { y: (2 * ((x / (a.length - 1) - 0.5) * f.width - f.u)) / mm, theory: (2 * f.radius) / mm }
      }
  }
  if (f.model !== 'Fraunhofer' || !['minimum', 'fringes'].includes(key)) return null
  const maximum = key === 'fringes'
  for (let i = mid + 1; i < a.length - 1; i++) {
    const [left, c, right] = [a[i - 1], a[i], a[i + 1]]
    const visible = maximum ? c > left && c >= right && c > 0.08 : c < left && c <= right
    if (!visible) continue
    const offset = (0.5 * (left - right)) / (left + right - 2 * c)
    const y = ((i + offset) * dx - f.width / 2 - f.u) / mm
    const diameter = maximum ? f.period : f.period ? f.period * f.count : f.aperture
    const theory = diameter
      ? (((f.wavelength * f.distance) / diameter) * (f.kind === 'circle' ? 1.22 : 1)) / mm
      : undefined
    return { y, theory }
  }
  return null
}
function measure(p: Project, t: Trace, s: Sweep) {
  const f = t.fields[s.detector],
    hits = t.readings[s.detector] ?? [],
    v = statistics(hits)
  const enabled = p.parts.filter((c) => c.enabled)
  if (s.metric === 'focus') {
    const optics = enabled.filter((c) => ['mirror', 'lens'].includes(catalog[c.kind].shape))
    const aligned = longitudinal(t, p.materials)
    const optic = optics.find((c) => c.id === s.component) ?? aligned?.optic ?? optics.at(-1)
    if (!optic) return null
    const point = focus(t, t.actual.find((c) => c.id === optic.id) ?? optic)
    if (!point) return null
    const source = enabled.find((c) => ['diverging', 'point'].includes(c.kind))
    const a = source ? dot(sub(optic.position, source.position), basis(optic.rotation)[0]) : NaN
    const prediction =
      optic.kind === 'ideal' && source && enabled.length <= 3 && a > 0
        ? 1 / (1 / optic.params.focal - 1 / a) / mm
        : aligned?.optic.id === optic.id
          ? aligned.paraxial / mm
          : undefined
    return { y: point.x / mm, theory: Number.isFinite(prediction) ? prediction : undefined }
  }
  if (f && !['power', 'indicated', 'opl', 'transmission', 'angle', 'elevation'].includes(s.metric))
    return fieldMetric(f, s.metric)
  if (hits.some((h) => h.reference) || (f && f.model !== 'Gaussian')) return null
  switch (s.metric) {
    case 'indicated':
    case 'power':
    case 'transmission': {
      const source = enabled.find((c) => c.kind === 'laser'),
        polar = enabled.find((c) => c.kind === 'polarizer')
      const gain = s.metric !== 'transmission' ? 1000 : 100 / t.emitted
      const theory =
        source &&
        polar &&
        enabled.length === 3 &&
        Math.abs(Math.abs(dot(basis(source.rotation)[0], basis(polar.rotation)[0])) - 1) < 1e-8 &&
        t.segments.some((r) => r.source === source.id && r.depth === 0 && r.target === polar.id)
          ? source.params.power *
            gain *
            dot(
              axis(basis(source.rotation), source.params.polarization),
              axis(basis(polar.rotation), polar.params.axis),
            ) **
              2
          : undefined
      return {
        y:
          (s.metric === 'indicated'
            ? (t.meters[s.detector]?.power ?? NaN)
            : f?.captured !== undefined
              ? f.captured * f.inputPower!
              : v.power) * gain,
        theory,
      }
    }
    case 'span':
      return { y: v.span / mm }
    case 'angular':
      return { y: v.angularSpread / deg }
    case 'elevation':
      return { y: v.elevation / deg }
    case 'blur': {
      const targets = enabled.filter((c) => c.kind === 'target')
      if (targets.length !== 1 || hits.some((h) => h.source !== targets[0].id)) return null
      return { y: targetBlur(t, hits) / mm }
    }
    case 'angle': {
      const src = enabled.find((c) => c.kind === 'laser'),
        mirror = enabled.find((c) => c.kind === 'mirror')
      if (
        src &&
        mirror &&
        enabled.length === 3 &&
        Math.abs(src.rotation[1]) + Math.abs(mirror.rotation[1]) < 1e-10 &&
        hits.length === 1 &&
        t.segments[t.segments[hits[0].segment].parent]?.target === mirror.id
      ) {
        const theta = 2 * mirror.rotation[2] + Math.PI - src.rotation[2]
        return { y: v.angle / deg, theory: Math.atan2(Math.sin(theta), Math.cos(theta)) / deg }
      }
      return { y: v.angle / deg }
    }
    case 'center':
      return { y: v.u / mm }
    case 'centerV':
      return { y: v.v / mm }
    case 'width':
      return { y: v.width / mm }
    case 'opl':
      return { y: v.opl / mm }
    default:
      return null
  }
}
const stepValue = (s: Sweep, i: number) =>
  +(s.start + i * s.step * Math.sign(s.end - s.start)).toPrecision(12)
/** The worker and the bench both construct a trial from the same snapshot.
 * Keep the readout index so a noisy sample can be reproduced exactly. */
export function trialProject(base: Project, s: Sweep, i: number): Project | null {
  if (!Number.isInteger(i) || i < 0 || i >= sampleCount(s)) return null
  const c = base.parts.find((c) => c.id === s.component)!
  const param = sweepFields(c, base).find((f) => f.key === s.key)!
  const x = stepValue(s, i)
  let materials = base.materials,
    part = withValue(c, param, x)
  if (param.key === 'testIndex') {
    let id = 'index-sweep'
    while (materials.some((m) => m.id === id)) id += '-'
    const absorption = materials.find((m) => m.id === c.material)?.absorption ?? 0
    materials = [...materials, { id, name: 'Test glass n = ' + x, index: x, absorption }]
    part = { ...c, material: id }
  } else if (geometryError(part) || Math.abs(valueOf(part, param) - x) > 1e-7) return null
  return {
    ...base,
    materials,
    parts: base.parts.map((a) => (a.id === part.id ? part : a)),
    analysis: {
      ...base.analysis,
      sweep: s,
      detector: s.metric === 'focus' ? base.analysis.detector : s.detector,
      trial: i,
    },
  }
}
export function sweepRow(base: Project, s: Sweep, i: number): StepResult {
  const x = stepValue(s, i)
  const p = trialProject(base, s, i)
  if (!p) return { x, y: null, reason: 'Invalid geometry or parameter' }
  const t = trace(p)
  const m = measure(p, t, s)
  if (!m || !Number.isFinite(m.y)) return { x, y: null, reason: 'No compatible reading' }
  return { x, ...m, reason: t.warnings[0] }
}
export function series(p: Project, s: Sweep, rows: StepResult[]): Series {
  const c = p.parts.find((c) => c.id === s.component)!
  const param = sweepFields(c, p).find((f) => f.key === s.key)!
  const [output, yUnit] = metrics[s.metric as Metric]
  return {
    setup: p,
    rows,
    config: s,
    source: c.name,
    parameter: param.title,
    xUnit: param.unit,
    output,
    yUnit,
    title: p.title,
    detector: s.metric === 'focus' ? 'Optic axis' : (p.parts.find((c) => c.id === s.detector)?.name ?? ''),
  }
}
