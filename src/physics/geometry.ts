import { catalog, type Part } from '../lab/catalog'
import { along, basis, dot, EPS, scale, sub, toLocal, toWorld, unit, X, type Basis, type Vec } from './math'

export interface Hit {
  t: number
  point: Vec
  normal: Vec
  local: Vec
  face: string
}
type LocalHit = { t: number; normal: Vec; face: string }
export type Face = { normal: Vec; offset: number; name: string }
export type Surface = {
  part: Part
  axes: Basis
  intersect: (origin: Vec, direction: Vec) => Hit | null
  contains: (point: Vec) => boolean
}
type Intersector = (o: Vec, d: Vec) => LocalHit | null
const parallel = 1e-12
export const maskRadius = 0.045
export function intersectPlane(o: Vec, d: Vec, n: Vec, offset = 0) {
  const denom = dot(n, d)
  if (Math.abs(denom) < parallel) return Infinity
  const t = (offset - dot(n, o)) / denom
  return t > EPS ? t : Infinity
}
/** Stable sag of the near cap, with a signed axial radius. Infinite radii denote flats. */
export function sag(r: number, rho: number) {
  if (!Number.isFinite(r)) return 0
  return (Math.sign(r) * rho * rho) / (Math.abs(r) + Math.sqrt(Math.max(0, r * r - rho * rho)))
}
export function radii(c: Part): [number, number] {
  const [a, b] = catalog[c.kind].signs ?? [0, 0]
  return [a ? a * c.params.radius : Infinity, b ? b * (c.params.radius2 ?? c.params.radius) : Infinity]
}
export function geometryError(c: Part): string | null {
  const spec = catalog[c.kind],
    p = c.params
  if (spec.signs) {
    const [r1, r2] = radii(c),
      a = p.diameter / 2
    if (Math.min(Math.abs(r1), Math.abs(r2)) <= a) return 'Radius must exceed half the diameter.'
    if (spec.shape === 'lens' && p.thickness + sag(r2, a) - sag(r1, a) < 0.0001)
      return 'Surfaces cross. Increase center thickness or radius, or reduce the diameter.'
  }
  if (p.spacing && p.spacing < p.slitWidth) return 'The period must be at least the slit width.'
  if (p.slits && (p.slits - 1) * p.spacing + p.slitWidth > 2 * maskRadius + 1e-12)
    return 'The grating must fit the 90 mm plate. Reduce the period or slit count.'
  if (c.kind === 'ideal' && Math.abs(p.focal) < 0.001)
    return 'Use a focal length of at least 1 mm in magnitude.'
  if (c.kind === 'white' && p.minWave >= p.maxWave) return 'Wavelength bounds must increase.'
  return null
}

export function footprint(c: Part): Vec[] {
  const { width: w, thickness: t, apex } = c.params
  if (catalog[c.kind].shape === 'prism') {
    const h = w / (2 * Math.tan(apex / 2))
    return [
      [0, (-2 * h) / 3, 0],
      [w / 2, h / 3, 0],
      [-w / 2, h / 3, 0],
    ]
  }
  return [
    [-t / 2, -w / 2, 0],
    [t / 2, -w / 2, 0],
    [t / 2, w / 2, 0],
    [-t / 2, w / 2, 0],
  ]
}
export function planes(c: Part): Face[] {
  const vertices = footprint(c)
  const faces = vertices.map((a, i) => {
    const [dx, dy] = sub(vertices[(i + 1) % vertices.length], a)
    const normal = unit([dy, -dx, 0])
    return { normal, offset: dot(normal, a), name: 'side ' + (i + 1) }
  })
  faces.push(
    { normal: [0, 0, 1], offset: c.params.height / 2, name: 'top' },
    { normal: [0, 0, -1], offset: c.params.height / 2, name: 'bottom' },
  )
  return faces
}
function fromPlanes(faces: Face[]): Intersector {
  // Clip the ray interval against each outward half-space, including interior starts.
  return (o, d) => {
    let near = -Infinity,
      far = Infinity,
      enter: Face | undefined,
      exit: Face | undefined
    for (const face of faces) {
      const denom = dot(face.normal, d)
      const gap = face.offset - dot(face.normal, o)
      if (Math.abs(denom) < parallel) {
        if (gap < -EPS) return null
        continue
      }
      const t = gap / denom
      if (denom < 0 && t > near) {
        near = t
        enter = face
      }
      if (denom > 0 && t < far) {
        far = t
        exit = face
      }
      if (near >= far || far <= EPS) return null
    }
    const f = near > EPS ? enter : exit
    return f ? { t: near > EPS ? near : far, normal: f.normal, face: f.name } : null
  }
}
// Solve a*t² + 2*b*t + c = 0, using the product of roots for the small one.
function roots(a: number, b: number, c: number): number[] {
  const disc = b * b - a * c
  if (disc < 0 || a < 1e-24) return []
  const q = -b - (b < 0 ? -1 : 1) * Math.sqrt(disc)
  return q === 0 ? [-b / a] : [q / a, c / q]
}
function curved(c: Part): Intersector {
  const p = c.params,
    a = p.diameter / 2
  const [r1, r2] = radii(c)
  const cylinder = catalog[c.kind].axis === 'cylindrical'
  const lens = catalog[c.kind].shape === 'lens'
  const t = lens ? p.thickness / 2 : 0
  const edge1 = -t + sag(r1, a),
    edge2 = t + sag(r2, a)
  return (o, d) => {
    let best = Infinity
    let hit: LocalHit | null = null
    function set(dist: number, normal: Vec, face: string) {
      if (dist > EPS && dist < best) {
        best = dist
        hit = { t: dist, normal, face }
      }
    }
    function cap(vertex: number, r: number, sign: number, name: string) {
      const center: Vec = [vertex + (Number.isFinite(r) ? r : 0), 0, 0]
      const oc = sub(o, center),
        dir: Vec = [...d]
      if (cylinder) {
        oc[2] = 0
        dir[2] = 0
      }
      const ts = Number.isFinite(r)
        ? roots(dot(dir, dir), dot(oc, dir), dot(oc, oc) - r * r)
        : [intersectPlane(o, d, X, vertex)]
      for (const dist of ts) {
        if (!(dist > EPS && dist < best)) continue
        const [x, y, z] = along(o, d, dist)
        if (cylinder ? Math.abs(y) > a || Math.abs(z) > a : y * y + z * z > a * a) continue
        if (Number.isFinite(r)) {
          if ((x - center[0]) * r > 0) continue
          set(dist, scale(unit([x - center[0], y, cylinder ? 0 : z]), -sign * Math.sign(r)), name)
        } else set(dist, [sign, 0, 0], name)
      }
    }
    cap(-t, r1, -1, 'front')
    if (lens) {
      cap(t, r2, 1, 'back')
      if (cylinder) {
        for (const s of [-1, 1]) {
          const ySide: Vec = [0, s, 0],
            zSide: Vec = [0, 0, s]
          const ty = intersectPlane(o, d, ySide, a),
            tz = intersectPlane(o, d, zSide, a)
          const u = along(o, d, ty),
            v = along(o, d, tz)
          if (Math.abs(u[2]) <= a && u[0] >= edge1 && u[0] <= edge2) set(ty, ySide, 'edge')
          if (Math.abs(v[1]) <= a && v[0] >= -t + sag(r1, v[1]) && v[0] <= t + sag(r2, v[1]))
            set(tz, zSide, 'edge')
        }
      } else {
        const [, y, z] = o,
          [, dy, dz] = d
        for (const dist of roots(dy * dy + dz * dz, y * dy + z * dz, y * y + z * z - a * a)) {
          if (!(dist > EPS && dist < best)) continue
          const q = along(o, d, dist)
          if (q[0] >= edge1 && q[0] <= edge2) set(dist, unit([0, q[1], q[2]]), 'edge')
        }
      }
    }
    return hit
  }
}

function flat(c: Part): Intersector {
  const p = c.params,
    spec = catalog[c.kind]
  return (o, d) => {
    const t = intersectPlane(o, d, X)
    if (!Number.isFinite(t)) return null
    const [, u, v] = along(o, d, t)
    let inside: boolean
    if (spec.shape === 'screen') inside = Math.abs(u) <= p.width / 2 && Math.abs(v) <= p.height / 2
    else if (spec.shape === 'cube')
      inside = Math.abs(u) <= p.diameter / Math.SQRT2 && Math.abs(v) <= p.diameter / 2
    else if (spec.shape === 'mask') inside = u * u + v * v <= maskRadius ** 2
    else if (spec.shape === 'iris')
      inside = u * u + v * v <= 0.05 ** 2 && u * u + v * v >= (p.opening / 2) ** 2
    else inside = u * u + v * v <= (p.diameter / 2) ** 2
    return inside ? { t, normal: [-1, 0, 0], face: 'plane' } : null
  }
}
export function compileSurface(c: Part): Surface {
  const spec = catalog[c.kind],
    axes = basis(c.rotation)
  const bounded = spec.shape === 'prism' || spec.shape === 'slab' ? planes(c) : null
  const isLens = spec.shape === 'lens' && spec.model === 'dielectric'
  const find = bounded ? fromPlanes(bounded) : isLens || spec.signs?.[0] ? curved(c) : flat(c)
  return {
    part: c,
    axes,
    intersect(origin, direction) {
      const o = toLocal(axes, sub(origin, c.position)),
        d = toLocal(axes, direction)
      const h = find(o, d)
      if (!h) return null
      return {
        ...h,
        point: along(origin, direction, h.t),
        local: along(o, d, h.t),
        normal: toWorld(axes, h.normal),
      }
    },
    contains(point) {
      const q = toLocal(axes, sub(point, c.position))
      if (bounded) return bounded.every((f) => dot(q, f.normal) < f.offset - EPS)
      if (!isLens) return false
      const [r1, r2] = radii(c),
        a = c.params.diameter / 2,
        t = c.params.thickness / 2
      const rho = spec.axis === 'cylindrical' ? Math.abs(q[1]) : Math.hypot(q[1], q[2])
      return rho < a && Math.abs(q[2]) < a && q[0] > -t + sag(r1, rho) && q[0] < t + sag(r2, rho)
    },
  }
}
