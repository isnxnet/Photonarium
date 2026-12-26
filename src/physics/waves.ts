import type { Part } from '../lab/catalog'
import { gaussian, gaussianDisk, gaussianPath, gaussianRectangle } from './gaussian'
import { along, basis, clamp, dist, dot, EPS, sub, toLocal } from './math'
import type { Reading, Trace } from './trace'
export { gaussian } from './gaussian'

export const sinc = (x: number) => (Math.abs(x) < 1e-6 ? 1 - (x * x) / 6 : Math.sin(x) / x)
export function slitIntensity(sinTheta: number, wavelength: number, width: number, d = 0, n = 1) {
  const alpha = (Math.PI * width * sinTheta) / wavelength
  const beta = (Math.PI * d * sinTheta) / wavelength
  // Reducing modulo π avoids indeterminate 0/0 at every grating order.
  const phase = beta - Math.PI * Math.round(beta / Math.PI)
  return ((sinc(alpha) * sinc(n * phase)) / sinc(phase)) ** 2
}
/** Bessel J1 by its absolutely convergent power series, then asymptotic expansion. */
export function besselJ1(x: number): number {
  if (x < 0) return -besselJ1(-x)
  if (x < 14) {
    let term = x / 2,
      result = term
    for (let k = 1; k < 50; k++) {
      term *= (-x * x) / (4 * k * (k + 1))
      result += term
      if (Math.abs(term) < 1e-16) break
    }
    return result
  }
  let p = 1,
    q = 0,
    a = 1
  for (let k = 1; k <= 12; k++) {
    a *= (4 - (2 * k - 1) ** 2) / (8 * k * x)
    if (k % 2) q += ((k - 1) % 4 === 0 ? 1 : -1) * a
    else p += (k % 4 === 0 ? 1 : -1) * a
  }
  return (
    Math.sqrt(2 / (Math.PI * x)) * (p * Math.cos(x - (3 * Math.PI) / 4) - q * Math.sin(x - (3 * Math.PI) / 4))
  )
}
export function airy(sinTheta: number, wavelength: number, diameter: number) {
  const q = (Math.PI * diameter * sinTheta) / wavelength
  return Math.abs(q) < 1e-8 ? 1 : ((2 * besselJ1(q)) / q) ** 2
}

/** Complex Fresnel integral C(t)+i S(t). Composite Simpson close to zero,
 * integration by parts for large arguments where direct quadrature aliases. */
export function fresnelCS(t: number): [number, number] {
  const x = Math.abs(t),
    sign = t < 0 ? -1 : 1
  if (x > 5) {
    const phase = (Math.PI * x * x) / 2,
      inv = 1 / (Math.PI * x * x)
    let f = 1,
      g = 1,
      F = 1,
      G = 1
    for (let i = 1; i <= 8; i++) {
      F *= -(4 * i - 1) * (4 * i - 3) * inv * inv
      G *= -(4 * i + 1) * (4 * i - 1) * inv * inv
      f += F
      g += G
    }
    f /= Math.PI * x
    g /= Math.PI ** 2 * x ** 3
    return [
      sign * (0.5 + f * Math.sin(phase) - g * Math.cos(phase)),
      sign * (0.5 - f * Math.cos(phase) - g * Math.sin(phase)),
    ]
  }
  const n = 2 * Math.ceil(16 + 6 * x * x),
    step = x / n
  let c = 0,
    s = 0
  for (let i = 0; i <= n; i++) {
    const ph = (Math.PI / 2) * (i * step) ** 2
    const a = i === 0 || i === n ? 1 : i % 2 === 0 ? 2 : 4
    c += a * Math.cos(ph)
    s += a * Math.sin(ph)
  }
  return [(sign * c * step) / 3, (sign * s * step) / 3]
}
export function fresnelSlit(u: number, distance: number, wavelength: number, width: number) {
  const k = Math.sqrt(2 / (wavelength * distance))
  const a = fresnelCS(k * (u - width / 2)),
    b = fresnelCS(k * (u + width / 2))
  return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) / 2
}
export type Field = {
  model: 'Fraunhofer' | 'Fresnel' | 'Gaussian'
  kind: string
  origin: string
  detector: string
  wavelength: number
  distance: number
  u: number
  v: number
  width: number
  height: number
  aperture: number
  period: number
  count: number
  scale: number
  resolution: number
  profile: Float64Array
  peak: number
  cutV: number
  radius?: number
  disk?: boolean
  inputPower?: number
  captured?: number
}
export function intensityAt(f: Field, u: number, v = 0) {
  if (f.disk && u * u + v * v > (f.width / 2) ** 2) return 0
  const x = u - f.u,
    y = v - f.v
  if (f.model === 'Gaussian') return Math.exp((-2 * (x * x + y * y)) / f.radius! ** 2)
  if (f.model === 'Fresnel') return fresnelSlit(x, f.distance, f.wavelength, f.aperture)
  if (f.kind === 'circle') {
    const r = Math.hypot(x, y)
    return airy(r / Math.hypot(f.distance, r), f.wavelength, f.aperture)
  }
  return slitIntensity(x / Math.hypot(f.distance, x), f.wavelength, f.aperture, f.period, f.count)
}

export function evaluateField(
  mask: Part,
  det: Part,
  h: Pick<Reading, 'u' | 'v' | 'wavelength'>,
  distance: number,
  interactive = false,
  beamRadius?: number,
): Field {
  const p = mask.params,
    w = h.wavelength
  const model = mask.kind === 'gaussian' ? 'Gaussian' : mask.kind === 'nearSlit' ? 'Fresnel' : 'Fraunhofer'
  const radius = model === 'Gaussian' ? (beamRadius ?? gaussian(p.waist, distance, w).radius) : undefined
  const aperture = p.aperture ?? p.slitWidth ?? 0,
    period = p.spacing ?? 0,
    count = p.slits ?? (mask.kind === 'double' ? 2 : 1)
  // Scale is a characteristic transverse feature on the actual detector.
  const scale =
    radius ??
    (model === 'Fresnel'
      ? Math.min(aperture, (w * distance) / aperture)
      : (w * distance) / (period ? period * count : aperture))
  const width = det.params.width ?? det.params.diameter,
    height = det.params.height ?? det.params.diameter
  const resolution =
    2 * Math.round(clamp((4 * width) / scale, interactive ? 180 : 560, interactive ? 440 : 4096)) + 1
  const cutV = det.params.width
    ? clamp(h.v, -height / 2, height / 2)
    : h.v * Math.min(1, width / 2 / (Math.hypot(h.u, h.v) || EPS))
  const field: Field = {
    cutV,
    kind: mask.kind,
    model,
    origin: mask.id,
    detector: det.id,
    wavelength: w,
    distance,
    disk: !det.params.width,
    u: h.u,
    v: h.v,
    width,
    height,
    aperture,
    period,
    count,
    scale,
    radius,
    resolution,
    peak: 0,
    profile: new Float64Array(resolution),
  }
  for (let i = 0; i < resolution; i++) {
    const v = intensityAt(field, (i / (resolution - 1) - 0.5) * width, cutV)
    field.profile[i] = v
    if (v > field.peak) field.peak = v
  }
  return field
}
function capturedPower(f: Field, power: number) {
  const r = f.radius!
  const fraction = f.disk
    ? gaussianDisk(f.width / 2, Math.hypot(f.u, f.v), r)
    : gaussianRectangle(f.width, f.height, f.u, f.v, r)
  f.captured = fraction
  f.inputPower = power
  return power * fraction
}

function checkSampling(f: Field, warnings: Set<string>) {
  if (f.model === 'Fraunhofer') {
    const halfSpan = ((f.count - 1) * f.period + f.aperture) / 2
    if (halfSpan ** 2 / (f.wavelength * f.distance) > 0.1)
      warnings.add('Far-field approximation may be inaccurate. Increase distance or reduce aperture size.')
  }
  if (f.width / (f.resolution - 1) > f.scale / 3)
    warnings.add('The profile is undersampled. Reduce detector width or increase feature size.')
}

/** A finite detector can intersect a wave field without a chief-ray hit.
 * Locate the axis on the extended detector plane only in isolated setups.
 * The geometric log retains the actual miss. */
function offAxisField(
  result: Trace,
  parts: Part[],
  detector: Part,
  interactive: boolean,
  warnings: Set<string>,
) {
  const active = parts.filter((c) => c.enabled)
  const s = result.segments.at(-1)
  if (!s || s.event !== 'escaped') return
  const previous = result.segments[s.parent]
  const gaussian =
    active.length === 2 &&
    result.segments.length === 1 &&
    active.some((c) => c.id === s.source && c.kind === 'gaussian')
  const diffraction =
    active.length === 3 &&
    result.segments.length === 2 &&
    previous?.event === 'aperture' &&
    detector.params.width
  if (!gaussian && !diffraction) return
  const origin = active.find((c) => c.id === (gaussian ? s.source : previous.target))!
  const axes = basis(detector.rotation)
  const cos = dot(axes[0], s.direction)
  if (Math.abs(cos) < 1 - 1e-8) return
  const a = basis(origin.rotation)
  if (
    Math.abs(dot(a[0], s.direction)) < 1 - 1e-8 ||
    (!gaussian && origin.kind !== 'circle' && Math.abs(dot(a[1], axes[1])) < 1 - 1e-8)
  )
    return
  const distance = dot(axes[0], sub(detector.position, s.start)) / cos
  if (distance <= EPS || distance >= s.length) return
  const point = along(s.start, s.direction, distance)
  const [, u, v] = toLocal(axes, sub(point, detector.position))
  const f = evaluateField(origin, detector, { u, v, wavelength: s.wavelength }, distance, interactive)
  result.fields[detector.id] = f
  if (gaussian) {
    const power = capturedPower(f, s.power)
    result.energy.escaped -= power
    result.energy.detected += power
  } else {
    result.energy.escaped -= s.power
    result.energy.reference += s.power
  }
  checkSampling(f, warnings)
}

/** Only attach fields to qualified, uninterrupted propagation paths.
 * An aperture is a reference plane. We do not infer input irradiance from one ray. */
export function detectorFields(result: Trace, parts: Part[], warnings: Set<string>, interactive = false) {
  const byId = new Map(parts.map((c) => [c.id, c]))
  for (const [id, hits] of Object.entries(result.readings)) {
    const detector = byId.get(id)!
    if (hits.length === 0) offAxisField(result, parts, detector, interactive, warnings)
    for (const h of hits) {
      const ray = result.segments[h.segment],
        source = byId.get(h.source)!
      const previous = ray.parent < 0 ? null : result.segments[ray.parent]
      const mask =
        previous?.event === 'aperture'
          ? byId.get(previous.target)!
          : source.kind === 'gaussian'
            ? source
            : null
      if (!mask) {
        if (h.reference) warnings.add('Only free propagation from the mask to the detector is supported.')
        continue
      }
      if (hits.length !== 1 || (source.kind !== 'gaussian' && !detector.params.width)) {
        warnings.add('Use one beam per detector and a rectangular screen for diffraction.')
        break
      }
      const a = basis(mask.rotation),
        b = basis(detector.rotation)
      const isGaussian = source.kind === 'gaussian'
      if (
        (!isGaussian && Math.abs(dot(a[0], h.direction)) < 1 - 1e-8) ||
        Math.abs(dot(b[0], h.direction)) < 1 - 1e-8 ||
        (!['circle', 'gaussian'].includes(mask.kind) && Math.abs(dot(a[1], b[1])) < 1 - 1e-8)
      ) {
        warnings.add('Wave profile unavailable. Align the aperture and screen with the source axis.')
        break
      }
      const beam = isGaussian ? gaussianPath(result, h, source, byId) : null
      if (isGaussian && !beam) {
        warnings.add(
          'Gaussian power unavailable. Use centered ideal lenses, plane mirrors or normal plates with 3 beam radii of clearance and paraxial angles.',
        )
        break
      }
      const f = evaluateField(
        mask,
        detector,
        h,
        isGaussian ? h.length : dist(ray.start, ray.end),
        interactive,
        beam?.radius,
      )
      if (beam) {
        result.energy.reference -= h.power
        h.reference = false
        h.power = capturedPower(f, h.power)
        result.energy.detected += h.power
        result.energy.escaped += f.inputPower! - h.power
      }
      result.fields[id] = f
      checkSampling(f, warnings)
    }
  }
}
