import * as T from 'three'
import { catalog, type Part } from '../lab/catalog'
import { footprint, geometryError, radii, sag } from '../physics/geometry'
import { add, along, basis, dist, toWorld, type Vec } from '../physics/math'
import { focus } from '../physics/measure'
import type { Segment, Trace } from '../physics/trace'

export type SurfaceNote = { position: Vec; segment: Segment }
export type SurfaceOverlay = { root: T.Group; notes: SurfaceNote[]; focal?: FocalNote }
export type FocalNote = { position: Vec; virtual: boolean; distance: number }

/** Finite contours are derived from optical dimensions, without the mechanical
 * rims or the visually enlarged slit symbols. */
function contours(part: Part, lines: number[]) {
  const p = part.params,
    spec = catalog[part.kind],
    axes = basis(part.rotation)
  const world = (v: Vec) => add(part.position, toWorld(axes, v))
  const line = (a: Vec, b: Vec) => lines.push(...world(a), ...world(b))
  const loop = (points: Vec[]) => points.forEach((q, i) => line(q, points[(i + 1) % points.length]))
  const rect = (x: number, y: number, z: number) =>
    loop([
      [x, y, z],
      [x, -y, z],
      [x, -y, -z],
      [x, y, -z],
    ])
  const circle = (x: number, r: number) =>
    loop(
      Array.from({ length: 72 }, (_, j) => {
        const a = (Math.PI * j) / 36
        return [x, r * Math.cos(a), r * Math.sin(a)] as Vec
      }),
    )
  const curve = (fn: (t: number) => Vec) => {
    for (let i = -24; i < 24; i++) line(fn(i / 24), fn((i + 1) / 24))
  }
  const r = p.diameter / 2
  switch (spec.shape) {
    case 'emitter':
      break
    case 'screen':
      rect(0, p.width / 2, p.height / 2)
      break
    case 'cube':
      rect(0, p.diameter / Math.SQRT2, r)
      break
    case 'slab':
    case 'prism': {
      const corners = footprint(part)
      const a = corners.map(([x, y]) => [x, y, -p.height / 2] as Vec)
      const b = corners.map(([x, y]) => [x, y, p.height / 2] as Vec)
      loop(a)
      loop(b)
      a.forEach((v, i) => line(v, b[i]))
      break
    }
    case 'iris':
      circle(0, p.opening / 2)
      circle(0, 0.05)
      break
    case 'mask':
      circle(0, 0.045)
      break
    case 'lens':
    case 'mirror': {
      const caps = spec.shape === 'lens' && spec.model !== 'ideal' ? radii(part) : [radii(part)[0]]
      caps.forEach((radius, i) => {
        const x = (i - 0.5) * (p.thickness ?? 0)
        const edge = x + sag(radius, r)
        if (spec.axis === 'cylindrical') {
          for (const sign of [-1, 1]) {
            curve((t) => [x + sag(radius, r * t), r * t, sign * r])
            line([edge, sign * r, -r], [edge, sign * r, r])
          }
        } else {
          circle(edge, r)
          if (Number.isFinite(radius)) {
            curve((t) => [x + sag(radius, r * t), r * t, 0])
            curve((t) => [x + sag(radius, r * t), 0, r * t])
          }
        }
      })
      break
    }
    default:
      circle(0, r)
  }
}

export function opticalSurfaces(parts: Part[], t: Trace, selected: string[]): SurfaceOverlay {
  const root = new T.Group(),
    notes: SurfaceNote[] = []
  const other: number[] = [],
    active: number[] = [],
    normals: number[] = []
  const byId = new Map(parts.map((c) => [c.id, c]))
  for (const c of parts)
    if (c.enabled && !geometryError(c)) contours(c, selected.includes(c.id) ? active : other)
  // One representative primary hit per face. In a bundle use the ray nearest
  // the optic center. Values come straight from the corresponding log record.
  const representatives = new Map<string, Segment>()
  for (const s of t.segments) {
    if (
      !s.normal ||
      s.branch ||
      !selected.includes(s.target) ||
      !['reflected', 'refracted', 'TIR', 'split'].includes(s.event)
    )
      continue
    const key = s.target + '/' + s.face
    const center = byId.get(s.target)!.position
    const prior = representatives.get(key)
    if (!prior || dist(s.end, center) < dist(prior.end, center)) representatives.set(key, s)
  }
  for (const s of representatives.values()) {
    const n = s.normal!
    for (let i = -10; i < 10; i++)
      normals.push(...along(s.end, n, i * 0.009), ...along(s.end, n, (i + 0.55) * 0.009))
    notes.push({ position: along(s.end, n, 0.092), segment: s })
    if (notes.length === 8) break
  }
  function batch(coords: number[], color: number, opacity: number) {
    if (!coords.length) return
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    const obj = new T.LineSegments(
      geometry,
      new T.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false }),
    )
    obj.renderOrder = 8
    root.add(obj)
  }
  batch(other, 0x75d5fc, 0.46)
  batch(active, 0xffaf66, 0.91)
  batch(normals, 0xffe1b5, 0.98)
  const optic = selected.length === 1 ? byId.get(selected[0]) : undefined
  const fit = optic && ['lens', 'mirror'].includes(catalog[optic.kind].shape) ? focus(t, optic) : null
  const focal =
    fit && fit.sense !== 'mixed'
      ? { position: fit.world, virtual: fit.sense === 'virtual', distance: fit.x }
      : undefined
  return { root, notes, focal }
}
