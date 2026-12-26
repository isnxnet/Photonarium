/** Right-handed world, X right, Y back, Z up. All lengths in metres, angles in radians. */
export type Vec = [number, number, number]
export const X: Vec = [1, 0, 0]
export const Y: Vec = [0, 1, 0]
export const Z: Vec = [0, 0, 1]
export const mm = 1e-3,
  nm = 1e-9,
  um = 1e-6,
  deg = Math.PI / 180
export const EPS = 1e-8
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
export const along = (p: Vec, d: Vec, t: number): Vec => [p[0] + t * d[0], p[1] + t * d[1], p[2] + t * d[2]]
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec) => Math.sqrt(dot(a, a))
export const dist = (a: Vec, b: Vec) => length(sub(a, b))
export const unit = (v: Vec): Vec => {
  const n = length(v)
  if (!(n > 1e-15 && Number.isFinite(n))) throw Error('A direction needs a finite nonzero length')
  return scale(v, 1 / n)
}
export const angle = (a: Vec, b: Vec) => Math.atan2(length(cross(a, b)), dot(a, b))
export type Basis = [Vec, Vec, Vec]
/** Rz Ry Rx maps the instrument's local axes into world axes. */
export function basis([a, b, c]: Vec): Basis {
  const u = Math.cos(a),
    v = Math.sin(a),
    r = Math.cos(b),
    s = Math.sin(b),
    t = Math.cos(c),
    w = Math.sin(c)
  return [
    [t * r, w * r, -s],
    [t * s * v - w * u, w * s * v + t * u, r * v],
    [t * s * u + w * v, w * s * u - t * v, r * u],
  ]
}
export const toWorld = ([x, y, z]: Basis, d: Vec): Vec => along(along(scale(x, d[0]), y, d[1]), z, d[2])
export const toLocal = ([x, y, z]: Basis, d: Vec): Vec => [dot(d, x), dot(d, y), dot(d, z)]
export function euler([x, y, z]: Basis): Vec {
  const projected = Math.hypot(x[0], x[1])
  const pitch = Math.atan2(-x[2], projected)
  // At vertical incidence roll and yaw share an axis. Preserve the transverse
  // orientation in a single yaw instead of sampling a pair of near-zero values.
  if (projected < 1e-12) return [0, pitch, Math.atan2(-y[0], y[1])]
  return [Math.atan2(y[2], z[2]), pitch, Math.atan2(x[1], x[0])]
}
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let n = Math.imul(a ^ (a >>> 15), a | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}
