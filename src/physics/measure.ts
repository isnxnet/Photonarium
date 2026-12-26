import { catalog, type Part } from '../lab/catalog'
import { gaussianInterval } from './gaussian'
import { add, angle, basis, EPS, mm, nm, sub, toLocal, toWorld, type Vec } from './math'
import type { Reading, Trace } from './trace'
import { intensityAt, type Field } from './waves'

export type Sample = { x: number; y: number; breakBefore?: boolean }
export function statistics(hits: Reading[]) {
  let power = 0,
    u = 0,
    v = 0,
    opl = 0,
    length = 0,
    low = Infinity,
    high = -Infinity
  for (const h of hits) {
    low = Math.min(low, h.u)
    high = Math.max(high, h.u)
    power += h.power
    u += h.power * h.u
    v += h.power * h.v
    length += h.length * h.power
    opl += h.opl * h.power
  }
  if (!power)
    return {
      power: 0,
      u: NaN,
      v: NaN,
      width: NaN,
      height: NaN,
      opl: NaN,
      length: NaN,
      angle: NaN,
      elevation: NaN,
      span: NaN,
      angularSpread: NaN,
    }
  u /= power
  v /= power
  let u2 = 0,
    v2 = 0,
    dx = 0,
    dy = 0,
    dz = 0
  for (const h of hits) {
    u2 += (h.u - u) ** 2 * h.power
    v2 += (h.v - v) ** 2 * h.power
    dx += h.power * h.direction[0]
    dy += h.power * h.direction[1]
    dz += h.power * h.direction[2]
  }
  const axis: Vec = [dx, dy, dz]
  const horizontal = Math.hypot(dx, dy)
  const defined = Math.hypot(horizontal, dz) > 1e-12 * power
  let angularSpread = defined ? 0 : NaN
  if (defined)
    for (const h of hits)
      if (h.power > 0) angularSpread = Math.max(angularSpread, 2 * angle(axis, h.direction))
  return {
    power,
    u,
    v,
    span: high - low,
    angularSpread,
    width: 4 * Math.sqrt(u2 / power),
    height: 4 * Math.sqrt(v2 / power),
    opl: opl / power,
    length: length / power,
    angle: horizontal > 1e-12 * power ? Math.atan2(dy, dx) : NaN,
    elevation: defined ? Math.atan2(dz, horizontal) : NaN,
  }
}
/** Sum the power of all rays reaching a detector in a wavelength sample, in µW. */
export function spectrum(hits: Reading[]): Sample[] {
  const bins = new Map<number, number>()
  for (const h of hits) {
    const w = Math.round((h.wavelength / nm) * 1e6) / 1e6
    bins.set(w, (bins.get(w) ?? 0) + h.power * 1e6)
  }
  return Array.from(bins, ([x, y]) => ({ x, y })).sort((a, b) => a.x - b.x)
}
export function extent(detector: Part): [number, number] {
  const p = detector.params
  return [p.width ?? p.diameter, p.height ?? p.diameter]
}
export function profile(hits: Reading[], detector: Part, count = 100): Sample[] {
  const [width] = extent(detector)
  const step = width / count
  const points = Array.from({ length: count }, (_, i) => ({ x: ((i + 0.5) * step - width / 2) / mm, y: 0 }))
  for (const h of hits) {
    const index = Math.min(count - 1, Math.max(0, Math.floor((h.u + width / 2) / step)))
    points[index].y += h.power * 1e6
  }
  return points
}
/** Signed axial position of minimum RMS spot, fitting outgoing straight lines. */
export function focus(tr: Trace, c: Part) {
  c = tr.actual.find((part) => part.id === c.id) ?? c
  const axes = basis(c.rotation)
  const glass = catalog[c.kind].model === 'dielectric'
  const samples = tr.segments.filter((s) => {
    const exit = tr.segments[s.parent]
    if (!exit || exit.target !== c.id || s.target === c.id || s.branch || !(s.power > 0)) return false
    if (!glass) return true
    // Only a direct passage through both optical faces qualifies. Rim exits
    // and internal returns remain visible in the ray log and detector plots.
    const entry = tr.segments[exit.parent]
    return (
      exit.event === 'refracted' &&
      entry?.target === c.id &&
      entry.event === 'refracted' &&
      ((entry.face === 'front' && exit.face === 'back') || (entry.face === 'back' && exit.face === 'front'))
    )
  })
  if (samples.length < 2) return null
  const source = tr.actual.find((p) => p.id === samples[0].source)
  if (source?.kind === 'target' || samples.some((s) => s.source !== samples[0].source)) return null
  const lines = samples.flatMap((s) => {
    const q = toLocal(axes, sub(s.start, c.position)),
      d = toLocal(axes, s.direction)
    if (Math.abs(d[0]) < 1e-9) return []
    const m = d[1] / d[0],
      n = d[2] / d[0]
    return [{ u: q[1] - q[0] * m, v: q[2] - q[0] * n, m, n, w: s.power, start: q[0], dx: d[0] }]
  })
  if (lines.length < 2) return null
  let w = 0,
    m = 0,
    n = 0,
    u = 0,
    v = 0
  for (const l of lines) {
    w += l.w
    m += l.m * l.w
    n += l.n * l.w
    u += l.u * l.w
    v += l.v * l.w
  }
  m /= w
  n /= w
  u /= w
  v /= w
  let s1 = 0,
    s2 = 0
  for (const l of lines) {
    s1 += l.w * ((l.m - m) * (l.u - u) + (l.n - n) * (l.v - v))
    s2 += l.w * ((l.m - m) ** 2 + (l.n - n) ** 2)
  }
  if (!(s2 > 1e-16 * w)) return null
  const x = -s1 / s2
  const centerU = u + m * x,
    centerV = v + n * x
  let variance = 0,
    forward = 0,
    backward = 0
  for (const l of lines) {
    variance += l.w * ((l.u + l.m * x - centerU) ** 2 + (l.v + l.n * x - centerV) ** 2)
    const distance = (x - l.start) / l.dx
    if (distance > EPS) forward++
    else if (distance < -EPS) backward++
  }
  const sense = forward === lines.length ? 'real' : backward === lines.length ? 'virtual' : 'mixed'
  return {
    x,
    u: centerU,
    v: centerV,
    rms: Math.sqrt(variance / w),
    sense,
    count: lines.length,
    world: add(c.position, toWorld(axes, [x, centerU, centerV])),
  }
}

export function fieldProfile(f: Field): Sample[] {
  return Array.from(f.profile, (y, i) => ({ x: ((i / (f.resolution - 1) - 0.5) * f.width) / mm, y }))
}
export function features(f: Field) {
  if (f.model === 'Gaussian') return { label: '1/e² diameter', value: (f.radius! * 2) / mm, unit: 'mm' }
  if (f.model === 'Fresnel')
    return { label: 'Fresnel number', value: (f.aperture / 2) ** 2 / (f.wavelength * f.distance), unit: '' }
  const q = (f.wavelength / (f.period || f.aperture)) * (f.kind === 'circle' ? 1.2196698912665045 : 1)
  return {
    label: f.period ? 'First order' : 'First minimum',
    value: q < 1 ? (f.distance * Math.tan(Math.asin(q))) / mm : NaN,
    unit: 'mm',
  }
}
export type Grid = {
  width: number
  height: number
  cols: number
  rows: number
  data: Float64Array
  maximum: number
  unit: string
}
/** Irradiance is an area average in rectangular detector pixels. Relative fields
 * are point samples of the specified analytical profile, with no power units. */
export function detectorGrid(hits: Reading[], detector: Part, field?: Field, cols = 160): Grid {
  const [width, height] = extent(detector)
  const rows = Math.max(16, Math.min(512, Math.round((height / width) * cols)))
  const values = new Float64Array(cols * rows)
  const integrated = field?.model === 'Gaussian' && !field.disk && field.inputPower !== undefined
  if (integrated) {
    const du = width / cols,
      dv = height / rows
    const horizontal = Float64Array.from({ length: cols }, (_, j) => {
      const u = j * du - width / 2 - field.u
      return gaussianInterval(u, u + du, field.radius!)
    })
    for (let i = 0; i < rows; i++) {
      const v = height / 2 - i * dv - field.v
      const irradiance = (field.inputPower! * gaussianInterval(v - dv, v, field.radius!)) / (du * dv)
      for (let j = 0; j < cols; j++) values[i * cols + j] = horizontal[j] * irradiance
    }
  } else if (field) {
    const translational = field.model !== 'Gaussian' && field.kind !== 'circle'
    for (let i = 0; i < rows; i++) {
      if (translational && i > 0) {
        values.copyWithin(i * cols, 0, cols)
        continue
      }
      for (let j = 0; j < cols; j++)
        values[i * cols + j] = intensityAt(
          field,
          ((j + 0.5) / cols - 0.5) * width,
          (0.5 - (i + 0.5) / rows) * height,
        )
    }
  } else
    for (const h of hits) {
      const x = Math.max(0, Math.min(cols - 1, Math.floor((h.u / width + 0.5) * cols)))
      const y = Math.max(0, Math.min(rows - 1, Math.floor((0.5 - h.v / height) * rows)))
      values[y * cols + x] += (h.power * cols * rows) / (width * height)
    }
  let maximum = 0
  for (const n of values) maximum = Math.max(maximum, n)
  return {
    width,
    height,
    cols,
    rows,
    data: values,
    maximum,
    unit: field && !integrated ? 'relative' : 'W/m²',
  }
}
export function heatmapRows(grid: Grid) {
  const { cols, rows, width, height } = grid
  return Array.from(grid.data, (value, i) => ({
    u_mm: ((((i % cols) + 0.5) / cols - 0.5) * width) / mm,
    v_mm: ((0.5 - (Math.floor(i / cols) + 0.5) / rows) * height) / mm,
    [grid.unit === 'relative' ? 'relative_intensity' : 'irradiance_W_per_m2']: value,
  }))
}

/** RMS of the individual image-point spot radii. The layout and magnification
 * of the underlying test target must not contribute to the defocus metric. */
export function targetBlur(t: Trace, hits: Reading[]) {
  const groups = new Map<string, Reading[]>()
  for (const h of hits) {
    const s = t.segments[h.segment]
    let emitted = s
    while (emitted.parent >= 0) emitted = t.segments[emitted.parent]
    const key = emitted.start.join(',')
    const group = groups.get(key) ?? []
    group.push(h)
    groups.set(key, group)
  }
  let moments = 0,
    weight = 0
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const center = statistics(group)
    for (const h of group) {
      weight += h.power
      moments += h.power * ((h.u - center.u) ** 2 + (h.v - center.v) ** 2)
    }
  }
  if (!weight) return NaN
  const rms = Math.sqrt(moments / weight)
  return rms < 1e-14 ? 0 : rms
}
