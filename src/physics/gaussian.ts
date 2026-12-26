import { catalog, type Part } from '../lab/catalog'
import { along, basis, clamp, dist, dot, EPS, sub } from './math'
import type { Reading, Trace } from './trace'

/** q = z + i zR, 1/q = 1/R - i λ/(π w²). All lengths are in metres. */
export type BeamParameter = { z: number; rayleigh: number }
export const initialQ = (waist: number, wavelength: number): BeamParameter => ({
  z: 0,
  rayleigh: (Math.PI * waist ** 2) / wavelength,
})
export const propagateQ = (q: BeamParameter, d: number): BeamParameter => ({
  z: q.z + d,
  rayleigh: q.rayleigh,
})

export function lensQ(q: BeamParameter, focal: number): BeamParameter {
  const { z, rayleigh: r } = q
  const denom = (focal - z) ** 2 + r ** 2
  return { z: (focal * (z * (focal - z) - r * r)) / denom, rayleigh: (focal * focal * r) / denom }
}
export function beamAt(q: BeamParameter, wavelength: number) {
  const { z, rayleigh } = q
  const waist = Math.sqrt((wavelength * rayleigh) / Math.PI)
  return {
    rayleigh,
    waist,
    radius: waist * Math.hypot(1, z / rayleigh),
    divergence: wavelength / (Math.PI * waist),
    curvature: z === 0 ? Infinity : z + rayleigh ** 2 / z,
    gouy: Math.atan2(z, rayleigh),
  }
}
export function gaussian(waist: number, z: number, wavelength: number) {
  return beamAt(propagateQ(initialQ(waist, wavelength), z), wavelength)
}

/** Power within a transverse interval. A positive-term expansion of erf
 * avoids cancellation. Beyond 6 the neglected tail is below double precision. */
function erf(x: number) {
  if (Math.abs(x) >= 6) return Math.sign(x)
  let term = x,
    sum = term
  for (let j = 1; j < 160; j++) {
    term *= (2 * x * x) / (2 * j + 1)
    sum += term
    if (Math.abs(term) <= Math.abs(sum) * 1e-16) break
  }
  return clamp((2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * sum, -1, 1)
}
export function gaussianInterval(a: number, b: number, radius: number) {
  return Math.max(0, 0.5 * (erf((Math.SQRT2 * b) / radius) - erf((Math.SQRT2 * a) / radius)))
}
export function gaussianRectangle(width: number, height: number, u: number, v: number, radius: number) {
  return (
    gaussianInterval(-width / 2 - u, width / 2 - u, radius) *
    gaussianInterval(-height / 2 - v, height / 2 - v, radius)
  )
}
/** Integrate radially from the chief-ray intercept to the edge of a disk.
 * For an exterior beam center, integrate the finite chord inside the detector
 * and substitute sin θ = (a/d) sin u to remove the tangent singularity. */
export function gaussianDisk(aperture: number, offset: number, radius: number) {
  if (offset - aperture > 5 * radius) return 0
  if (offset === 0) return -Math.expm1(-2 * (aperture / radius) ** 2)
  if (aperture - offset > 5 * radius) return 1
  const fn =
    offset > aperture
      ? (a: number) => {
          const b = aperture * Math.cos(a)
          const h = (offset - aperture) * (offset + aperture)
          const c = Math.sqrt(h + b * b)
          const near = h / (c + b)
          return (b / c) * Math.exp(-2 * (near / radius) ** 2) * -Math.expm1((-8 * b * c) / radius ** 2)
        }
      : (a: number) => {
          const c = offset * Math.cos(a)
          const h = (aperture - offset) * (aperture + offset)
          const l = Math.sqrt(h + c * c)
          const edge = c > 0 ? h / (l + c) : l - c
          return -Math.expm1(-2 * (edge / radius) ** 2)
        }
  function integrate(a: number, b: number, fa: number, fb: number, fc: number, budget: number): number {
    const c = (a + b) / 2,
      fl = fn((a + c) / 2),
      fr = fn((c + b) / 2)
    const coarse = ((b - a) / 6) * (fa + 4 * fc + fb)
    const fine = ((b - a) / 12) * (fa + 4 * fl + 2 * fc + 4 * fr + fb)
    if (budget === 0 || Math.abs(fine - coarse) < 1e-12) return fine + (fine - coarse) / 15
    return integrate(a, c, fa, fc, fl, budget - 1) + integrate(c, b, fc, fb, fr, budget - 1)
  }
  const pi = Math.PI
  const range = offset > aperture ? pi / 2 : pi
  return clamp(
    (integrate(0, range / 2, fn(0), fn(range / 2), fn(range / 4), 20) +
      integrate(range / 2, range, fn(range / 2), fn(range), fn((3 * range) / 4), 20)) /
      pi,
    0,
    1,
  )
}

/** Free propagation and centered ideal lenses change q. A planar fold mirror
 * rotates the propagation frame, while uniform plates change the ray's power
 * and polarization. None of these elements may clip the modeled mode. */
export function gaussianPath(t: Trace, h: Reading, source: Part, parts: Map<string, Part>) {
  let q = initialQ(source.params.waist, h.wavelength)
  const path: number[] = []
  const stops = Array.from(parts.values()).filter(
    (c) =>
      c.enabled &&
      (c.kind === 'iris' ||
        c.kind === 'ideal' ||
        catalog[c.kind].shape === 'plate' ||
        c.kind === 'mirror' ||
        c.kind === 'stageMirror'),
  )
  for (let i = h.segment; i >= 0; i = t.segments[i].parent) path.push(i)
  const legs: { index: number; q: BeamParameter }[] = []
  for (const index of path.reverse()) {
    const s = t.segments[index],
      distance = dist(s.start, s.end)
    if (beamAt(q, h.wavelength).divergence > 0.1) return null
    for (const pupil of stops) {
      const normal = basis(pupil.rotation)[0],
        cos = dot(normal, s.direction)
      if (Math.abs(cos) < 1e-12) continue
      const z = dot(normal, sub(pupil.position, s.start)) / cos
      if (z <= EPS || z >= distance - EPS) continue
      const offset = dist(along(s.start, s.direction, z), pupil.position)
      const margin = (3 * beamAt(propagateQ(q, z), h.wavelength).radius) / Math.abs(cos)
      if (pupil.kind === 'iris') {
        if (offset + margin > pupil.params.opening / 2 && offset - margin < 0.05) return null
      } else if (offset - margin < pupil.params.diameter / 2) return null
    }
    legs.push({ index, q })
    q = propagateQ(q, distance)
    if (index === h.segment) break
    const part = parts.get(s.target)
    if (!part) return null
    const offset = dist(s.end, part.position)
    const cosine = Math.abs(dot(basis(part.rotation)[0], s.direction))
    const fold = s.event === 'reflected' && (part.kind === 'mirror' || part.kind === 'stageMirror')
    if (!fold && cosine < 1 - 1e-8) return null
    if (part.params.diameter / 2 < offset + (3 * beamAt(q, h.wavelength).radius) / cosine) return null
    if (fold || s.event === 'polarized' || s.event === 'filtered') continue
    if (s.event !== 'focused' || part.kind !== 'ideal' || offset > 1e-7) return null
    q = lensQ(q, part.params.focal)
  }
  for (const leg of legs) t.segments[leg.index].beamQ = leg.q
  return beamAt(q, h.wavelength)
}
