import { catalog } from '../lab/catalog'
import { footprint, maskRadius, radii, sag, type Hit, type Surface } from './geometry'
import { EPS, type Vec } from './math'

type Bounds = { lo: Vec; hi: Vec }
type Item = Bounds & { surface: Surface; order: number }
type Node = Bounds & ({ items: Item[] } | { left: Node; right: Node })
type Nearest = { surface: Surface; hit: Hit }

/** Compute a conservative world box from the local half-extents. The broad
 * phase can only skip empty space. All final hits use the analytic surfaces. */
function bound(surface: Surface, order: number): Item {
  const { part, axes } = surface,
    p = part.params,
    spec = catalog[part.kind]
  let x = 0,
    y = p.diameter / 2,
    z = y
  switch (spec.shape) {
    case 'slab':
    case 'screen':
      x = (p.thickness ?? 0) / 2
      y = p.width / 2
      z = p.height / 2
      break
    case 'prism': {
      const vertices = footprint(part)
      x = Math.max(...vertices.map((v) => Math.abs(v[0])))
      y = Math.max(...vertices.map((v) => Math.abs(v[1])))
      z = p.height / 2
      break
    }
    case 'mirror':
    case 'lens': {
      const [r1, r2] = radii(part)
      x = (p.thickness ?? 0) / 2 + Math.max(Math.abs(sag(r1, y)), Math.abs(sag(r2, y)))
      break
    }
    case 'cube':
      y = p.diameter / Math.SQRT2
      break
    case 'mask':
      y = z = maskRadius
      break
    case 'iris':
      y = z = 0.05
      break
  }
  const lo: Vec = [0, 0, 0],
    hi: Vec = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    const e = x * Math.abs(axes[0][i]) + y * Math.abs(axes[1][i]) + z * Math.abs(axes[2][i]) + 4 * EPS
    lo[i] = part.position[i] - e
    hi[i] = part.position[i] + e
  }
  return { lo, hi, surface, order }
}
function split(items: Item[]): Node {
  const lo: Vec = [Infinity, Infinity, Infinity],
    hi: Vec = [-Infinity, -Infinity, -Infinity]
  for (const item of items)
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], item.lo[i])
      hi[i] = Math.max(hi[i], item.hi[i])
    }
  if (items.length <= 3) return { items, lo, hi }
  let axis = 0
  for (let i = 1; i < 3; i++) if (hi[i] - lo[i] > hi[axis] - lo[axis]) axis = i
  items.sort((a, b) => a.surface.part.position[axis] - b.surface.part.position[axis])
  const middle = items.length >> 1
  return { lo, hi, left: split(items.slice(0, middle)), right: split(items.slice(middle)) }
}
function encloses(b: Bounds, o: Vec) {
  return (
    o[0] >= b.lo[0] &&
    o[0] <= b.hi[0] &&
    o[1] >= b.lo[1] &&
    o[1] <= b.hi[1] &&
    o[2] >= b.lo[2] &&
    o[2] <= b.hi[2]
  )
}
function entry(b: Bounds, o: Vec, d: Vec, max: number) {
  let near = 0,
    far = max
  for (let i = 0; i < 3; i++) {
    const v = d[i]
    if (v === 0) {
      if (o[i] < b.lo[i] || o[i] > b.hi[i]) return Infinity
      continue
    }
    const a = (b.lo[i] - o[i]) / v,
      c = (b.hi[i] - o[i]) / v
    near = Math.max(near, Math.min(a, c))
    far = Math.min(far, Math.max(a, c))
    if (near > far) return Infinity
  }
  return near
}
export function surfaceQuery(surfaces: Surface[], accelerate = surfaces.length >= 10) {
  const tree = accelerate && surfaces.length ? split(surfaces.map(bound)) : null
  function mediumAt(o: Vec) {
    if (!tree) return surfaces.find((s) => s.contains(o))?.part ?? null
    let first = Infinity
    function visit(node: Node) {
      if (!encloses(node, o)) return
      if ('items' in node) {
        for (const it of node.items)
          if (it.order < first && encloses(it, o) && it.surface.contains(o)) first = it.order
      } else {
        visit(node.left)
        visit(node.right)
      }
    }
    visit(tree)
    return surfaces[first]?.part ?? null
  }
  function nearest(o: Vec, d: Vec, maxDistance: number): Nearest | null {
    let distance = maxDistance,
      order = Infinity
    let result: Nearest | null = null
    if (!tree) {
      for (const surface of surfaces) {
        const hit = surface.intersect(o, d)
        if (hit && hit.t < distance) {
          result = { surface, hit }
          distance = hit.t
        }
      }
      return result
    }
    function visit(node: Node) {
      if ('items' in node) {
        for (const it of node.items) {
          if (entry(it, o, d, distance) > distance) continue
          const h = it.surface.intersect(o, d)
          // Preserve the original part order at exact ties and the finite
          // board cutoff, even when the search visits the far side first.
          if (h && (h.t < distance || (h.t === distance && h.t < maxDistance && it.order < order))) {
            result = { surface: it.surface, hit: h }
            distance = h.t
            order = it.order
          }
        }
        return
      }
      const left = entry(node.left, o, d, distance),
        right = entry(node.right, o, d, distance)
      const first = left <= right
      if (Math.min(left, right) <= distance) visit(first ? node.left : node.right)
      if (Math.max(left, right) <= distance) visit(first ? node.right : node.left)
    }
    if (entry(tree, o, d, distance) <= distance) visit(tree)
    return result
  }
  return { nearest, mediumAt }
}
