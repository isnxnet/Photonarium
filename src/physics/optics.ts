import { along, clamp, dot, scale, sub, unit, type Vec } from './math'

/** The unit normal can face either way. Input direction points toward the surface. */
export function reflect(d: Vec, normal: Vec): Vec {
  return unit(along(d, normal, -2 * dot(d, normal)))
}

export function refract(d: Vec, normal: Vec, n1: number, n2: number) {
  if (!(n1 > 0 && n2 > 0)) throw Error('Invalid refractive index')
  const n = dot(normal, d) > 0 ? scale(normal, -1) : normal
  const cosI = clamp(-dot(n, d), 0, 1)
  const ratio = n1 / n2
  const k = 1 - ratio * ratio * (1 - cosI * cosI)
  if (n1 === n2) return { direction: d, R: 0, T: 1, tir: false }
  if (k < 0) return { direction: reflect(d, n), R: 1, T: 0, tir: true }
  const cosT = Math.sqrt(k)
  const direction = unit(along(scale(d, ratio), n, ratio * cosI - cosT))
  // Unpolarized power, lossless interface. Transmitted flux includes obliquity.
  const s = (n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT)
  const p = (n1 * cosT - n2 * cosI) / (n1 * cosT + n2 * cosI)
  const R = clamp(0.5 * (s * s + p * p), 0, 1)
  return { direction, R, T: 1 - R, tir: false }
}
export const criticalAngle = (from: number, to: number) => (from > to ? Math.asin(to / from) : null)

/** Ideal thin lens in local coordinates, at x=0. Slope kick is reciprocal. */
export function throughThinLens(p: Vec, d: Vec, f: number) {
  if (!f || !Number.isFinite(f)) throw Error('Nonzero focal length required')
  return unit(sub(d, scale([0, p[1], p[2]], Math.abs(d[0]) / f)))
}
export function lensmaker(n: number, r1: number, r2: number, thickness: number) {
  return 1 / ((n - 1) * (1 / r1 - 1 / r2 + ((n - 1) * thickness) / (n * r1 * r2)))
}
